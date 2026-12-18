/**
 * 备份与恢复（PRD 11.2.1 —— 编排层；校验/迁移/合并为纯函数 backupCore.ts）
 * - exportBackup：按档案分组导出全部本地实体（不含缓存图片/音频）
 * - restoreBackup：校验 → 迁移 → 原子应用（合并/覆盖），失败回滚不留半导入数据
 * - 合并：同 id 实体取较新 updatedAt；设置以本机为准（备份 settings 不覆盖本地）；
 *   掌握状态以证据重算为准（不采用备份 mastery）
 * - 恢复后记录 BackupMetadata；最近一次恢复记录可在家长中心查看
 */
import type { BackupMetadata, ChildProfile } from '@/data/entities';
import { db } from '@/services/storage/db';
import { recomputeAllMastery } from '@/services/progress/masteryService';
import {
  buildBackupFile,
  makeRestoreMetadata,
  mergeByUpdatedAt,
  migrateBackup,
  type BackupFile,
  type BackupProfile,
} from './backupCore';

export interface RestoreResult {
  ok: boolean;
  errors: string[];
  preview: { profileCount: number; newProfileCount: number } | null;
}

/** 导出全部档案数据为备份 JSON */
export async function exportBackup(appVersion: string): Promise<BackupFile> {
  const profiles = await db.profiles.toArray();
  const grouped: BackupProfile[] = [];
  for (const profile of profiles) {
    const [settings, sessions, attempts, evidence, mastery, reviewSchedule, rewards] = await Promise.all([
      db.settings.get(`settings_${profile.id}`),
      db.sessions.where('profileId').equals(profile.id).toArray(),
      db.attempts.where('profileId').equals(profile.id).toArray(),
      db.evidence.where('profileId').equals(profile.id).toArray(),
      db.mastery.where('profileId').equals(profile.id).toArray(),
      db.reviewSchedule.where('profileId').equals(profile.id).toArray(),
      db.rewards.where('profileId').equals(profile.id).toArray(),
    ]);
    if (!settings) continue;
    grouped.push({
      profile,
      settings,
      sessions,
      attempts,
      evidence,
      mastery,
      reviewSchedule,
      rewards,
    });
  }
  return buildBackupFile(grouped, appVersion);
}

/** 合并模式：本机与备份逐实体取较新者；设置本机优先；mastery 不入库（恢复后重算） */
async function applyMerge(backup: BackupFile): Promise<void> {
  const localProfiles = await db.profiles.toArray();
  const localIds = new Set(localProfiles.map((p) => p.id));

  await db.transaction('rw', [db.profiles, db.settings, db.sessions, db.attempts, db.evidence, db.mastery, db.reviewSchedule, db.rewards], async () => {
    for (const bp of backup.profiles) {
      const localProfile = localProfiles.find((p) => p.id === bp.profile.id);
      // 档案行：取较新者
      await db.profiles.put(localProfile && localProfile.updatedAt >= bp.profile.updatedAt ? localProfile : bp.profile);
      if (!localProfile) {
        // 新档案：导入其设置
        await db.settings.put(bp.settings);
      }
      // 设置类字段冲突以本机为准（11.2.1）：已存在档案不采用备份 settings
      const putAll = async <T extends { id: string; updatedAt: string }>(table: { bulkPut: (rows: T[]) => Promise<unknown> }, local: T[], incoming: T[]) => {
        const merged = mergeByUpdatedAt(local, incoming);
        if (merged.length > 0) await table.bulkPut(merged);
      };
      await putAll(db.sessions, await db.sessions.where('profileId').equals(bp.profile.id).toArray(), bp.sessions);
      await putAll(db.attempts, await db.attempts.where('profileId').equals(bp.profile.id).toArray(), bp.attempts);
      await putAll(db.evidence, await db.evidence.where('profileId').equals(bp.profile.id).toArray(), bp.evidence);
      // mastery 不采用备份值：恢复后由证据重算
      await putAll(db.reviewSchedule, await db.reviewSchedule.where('profileId').equals(bp.profile.id).toArray(), bp.reviewSchedule);
      await putAll(db.rewards, await db.rewards.where('profileId').equals(bp.profile.id).toArray(), bp.rewards);
    }
  });
  // 掌握状态以证据重算结果为准（11.2.1 合并规则）
  for (const bp of backup.profiles) {
    if (localIds.has(bp.profile.id)) await recomputeAllMastery(bp.profile.id);
  }
}

/** 覆盖模式：清空本机全部档案后导入备份（含设置与口音）；调用方须完成二次确认 */
async function applyOverwrite(backup: BackupFile): Promise<void> {
  await db.transaction(
    'rw',
    [db.profiles, db.settings, db.sessions, db.attempts, db.evidence, db.mastery, db.reviewSchedule, db.rewards],
    async () => {
      await Promise.all([
        db.profiles.clear(), db.settings.clear(), db.sessions.clear(), db.attempts.clear(),
        db.evidence.clear(), db.mastery.clear(), db.reviewSchedule.clear(), db.rewards.clear(),
      ]);
      for (const bp of backup.profiles) {
        await db.profiles.add(bp.profile);
        await db.settings.put(bp.settings);
        if (bp.sessions.length > 0) await db.sessions.bulkAdd(bp.sessions);
        if (bp.attempts.length > 0) await db.attempts.bulkAdd(bp.attempts);
        if (bp.evidence.length > 0) await db.evidence.bulkAdd(bp.evidence);
        // mastery 由证据重算（保持一致口径）
        if (bp.reviewSchedule.length > 0) await db.reviewSchedule.bulkAdd(bp.reviewSchedule);
        if (bp.rewards.length > 0) await db.rewards.bulkAdd(bp.rewards);
      }
    },
  );
  for (const bp of backup.profiles) await recomputeAllMastery(bp.profile.id);
}

export type RestoreMode = 'merge' | 'overwrite';

/**
 * 恢复备份（11.2.1 流程 1–5）：校验/迁移失败不改动现有数据；
 * 应用阶段走单一事务，任一步失败自动回滚（Dexie 事务原子性）。
 */
export async function restoreBackup(file: unknown, mode: RestoreMode, appVersion: string): Promise<RestoreResult> {
  const migration = migrateBackup(file);
  if (!migration.ok || !migration.data) {
    return { ok: false, errors: migration.errors, preview: null };
  }
  const backup = migration.data;
  const localIds = new Set((await db.profiles.toArray()).map((p) => p.id));
  const preview = {
    profileCount: backup.profiles.length,
    newProfileCount: backup.profiles.filter((p) => !localIds.has(p.profile.id)).length,
  };

  try {
    if (mode === 'overwrite') await applyOverwrite(backup);
    else await applyMerge(backup);
  } catch (err) {
    return { ok: false, errors: [`恢复写入失败，已回滚，现有数据保持不变（${err instanceof Error ? err.message : String(err)}）`], preview };
  }

  const meta = makeRestoreMetadata('restore', mode, appVersion, backup);
  await db.backupMeta.add(meta);
  return { ok: true, errors: [], preview };
}

/** 最近一次恢复记录（家长中心展示，11.2.1） */
export async function latestRestoreMeta(): Promise<BackupMetadata | null> {
  const rows = await db.backupMeta.orderBy('createdAt').reverse().limit(1).toArray();
  return rows[0] ?? null;
}

/** 本机档案清单（恢复预览用） */
export async function localProfiles(): Promise<ChildProfile[]> {
  return db.profiles.toArray();
}
