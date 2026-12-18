/**
 * 备份与恢复核心（PRD 11.2.1 —— 纯函数，可单元测试；验收 A14/A28）
 *
 * 备份格式：
 * { format: "wordsprout-backup", schemaVersion: 1, exportedAt, appVersion,
 *   profiles: [{ profile, settings, sessions, attempts, evidence, mastery, reviewSchedule, rewards }] }
 *
 * 规则：
 * - 恢复前先格式/Schema 校验，不合法则拒绝并提示具体错误，不改动现有数据
 * - schemaVersion：低于当前 → 迁移后继续；高于当前 → 拒绝（"备份来自更新版本的应用"）
 * - 合并：同 ID 实体按 updatedAt 取较新者；证据按 id 去重；设置类字段以本机为准
 *   （merge 模式不采用备份 settings）；掌握状态以证据重算为准（不直接采用备份值）
 * - 覆盖：清空后导入（含设置），须二次确认；默认选中"合并"
 */
import type {
  ActivityAttempt,
  AppSettings,
  BackupMetadata,
  ChildProfile,
  LearningSession,
  MasteryState,
  ReviewSchedule,
  RewardRecord,
  SkillEvidence,
} from '@/data/entities';

export const BACKUP_FORMAT = 'wordsprout-backup';
export const BACKUP_SCHEMA_VERSION = 1;

export interface BackupProfile {
  profile: ChildProfile;
  settings: AppSettings;
  sessions: LearningSession[];
  attempts: ActivityAttempt[];
  evidence: SkillEvidence[];
  mastery: MasteryState[];
  reviewSchedule: ReviewSchedule[];
  rewards: RewardRecord[];
}

export interface BackupFile {
  format: string;
  schemaVersion: number;
  exportedAt: string;
  appVersion: string;
  profiles: BackupProfile[];
}

export interface BackupValidation {
  ok: boolean;
  errors: string[];
}

export function validateBackup(data: unknown): BackupValidation {
  const errors: string[] = [];
  const d = data as Partial<BackupFile> | null;
  if (!d || typeof d !== 'object') {
    return { ok: false, errors: ['备份文件内容为空或不是对象'] };
  }
  if (d.format !== BACKUP_FORMAT) errors.push(`备份格式标识不正确（期望 ${BACKUP_FORMAT}，实际 ${String(d.format)}）`);
  if (typeof d.schemaVersion !== 'number') errors.push('缺少 schemaVersion 字段');
  if (typeof d.exportedAt !== 'string') errors.push('缺少 exportedAt 字段');
  if (!Array.isArray(d.profiles)) {
    errors.push('缺少 profiles 数组');
  } else {
    for (const [i, p] of d.profiles.entries()) {
      if (!p?.profile?.id) errors.push(`profiles[${i}] 缺少档案实体（profile.id）`);
      if (!p?.settings?.profileId) errors.push(`profiles[${i}] 缺少设置实体（settings.profileId）`);
    }
  }
  return { ok: errors.length === 0, errors };
}

export interface MigrationResult {
  ok: boolean;
  errors: string[];
  data: BackupFile | null;
}

/** schemaVersion 低于当前时逐版本迁移（当前 v1 为基线；未来版本在此追加迁移函数） */
export function migrateBackup(data: unknown): MigrationResult {
  const validation = validateBackup(data);
  if (!validation.ok) return { ok: false, errors: validation.errors, data: null };
  const backup = data as BackupFile;
  if (backup.schemaVersion > BACKUP_SCHEMA_VERSION) {
    return { ok: false, errors: [`备份来自更新版本的应用（schemaVersion ${backup.schemaVersion} > 当前 ${BACKUP_SCHEMA_VERSION}），请升级应用后再恢复`], data: null };
  }
  // v1 为当前版本：无迁移步骤。未来迁移按版本号依次执行。
  return { ok: true, errors: [], data: backup };
}

/** 合并实体列表：同 id 按 updatedAt 取较新者，id 去重（PRD 11.2.1 合并规则） */
export function mergeByUpdatedAt<T extends { id: string; updatedAt: string }>(local: readonly T[], incoming: readonly T[]): T[] {
  const byId = new Map<string, T>();
  for (const e of [...local, ...incoming]) {
    const existing = byId.get(e.id);
    if (!existing || e.updatedAt >= existing.updatedAt) byId.set(e.id, e);
  }
  return [...byId.values()];
}

export interface MergePreview {
  /** 备份中的档案 id */
  profileIds: string[];
  /** 本机已有的档案 id（与备份重叠者走合并） */
  overlappingProfileIds: string[];
  /** 新档案数（本机没有的） */
  newProfileCount: number;
  /** 预计新增/更新的实体数（按实体类型） */
  entityCounts: Record<string, { incoming: number; merged: number }>;
}

/** 合并预览（恢复前展示将变更的档案数与实体数，PRD 11.2.1 第 4 条） */
export function buildMergePreview(
  localProfiles: readonly { profileId: string; entities: Record<string, Array<{ id: string; updatedAt: string }>> }[],
  backup: BackupFile,
): MergePreview {
  const localIds = new Set(localProfiles.map((p) => p.profileId));
  const overlapping = backup.profiles.map((p) => p.profile.id).filter((id) => localIds.has(id));
  const entityCounts: MergePreview['entityCounts'] = {};
  const ENTITY_KEYS = ['sessions', 'attempts', 'evidence', 'mastery', 'reviewSchedule', 'rewards'] as const;
  for (const key of ENTITY_KEYS) {
    let incoming = 0;
    let merged = 0;
    for (const bp of backup.profiles) {
      const list = (bp[key] ?? []) as Array<{ id: string; updatedAt: string }>;
      incoming += list.length;
      const local = localProfiles.find((p) => p.profileId === bp.profile.id)?.entities[key] ?? [];
      merged += mergeByUpdatedAt(local, list).length;
    }
    entityCounts[key] = { incoming, merged };
  }
  return {
    profileIds: backup.profiles.map((p) => p.profile.id),
    overlappingProfileIds: overlapping,
    newProfileCount: backup.profiles.filter((p) => !localIds.has(p.profile.id)).length,
    entityCounts,
  };
}

/** 构建备份文件（导出用；按档案分组，PRD 11.2.1 格式） */
export function buildBackupFile(
  profiles: BackupProfile[],
  appVersion: string,
  now: Date = new Date(),
): BackupFile {
  return {
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    appVersion,
    profiles,
  };
}

/** 恢复元数据记录（PRD 11.2.1：恢复完成后记录 BackupMetadata） */
export function makeRestoreMetadata(
  source: 'restore',
  mode: 'merge' | 'overwrite',
  appVersion: string,
  backup: BackupFile,
  now: Date = new Date(),
): BackupMetadata {
  const entityCounts: Record<string, number> = {};
  for (const p of backup.profiles) {
    for (const key of ['sessions', 'attempts', 'evidence', 'mastery', 'reviewSchedule', 'rewards'] as const) {
      entityCounts[key] = (entityCounts[key] ?? 0) + (p[key]?.length ?? 0);
    }
  }
  return {
    id: `restore_${now.getTime()}`,
    createdAt: now.toISOString(),
    source,
    mode,
    schemaVersion: backup.schemaVersion,
    appVersion,
    profileCount: backup.profiles.length,
    entityCounts,
    updatedAt: now.toISOString(),
  };
}
