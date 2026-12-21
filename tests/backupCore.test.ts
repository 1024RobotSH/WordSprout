/**
 * 备份与恢复核心（PRD 11.2.1 / 验收 A14/A28）—— 纯函数单元测试
 * 覆盖：格式校验拒绝 / schemaVersion 迁移与更新版本拒绝 / 合并取较新 / 证据 id 去重 /
 * 预览统计 / 恢复元数据。
 */
import { describe, expect, it } from 'vitest';
import {
  BACKUP_FORMAT,
  BACKUP_SCHEMA_VERSION,
  buildBackupFile,
  buildMergePreview,
  makeRestoreMetadata,
  mergeByUpdatedAt,
  migrateBackup,
  validateBackup,
  type BackupFile,
} from '@/services/backup/backupCore';

const profileRow = (id: string): BackupFile['profiles'][number] => ({
  profile: { id, nickname: '小芽', avatar: '🐣', createdAt: 'x', settingsRef: `settings_${id}`, updatedAt: 'x' },
  settings: {
    id: `settings_${id}`, profileId: id, accent: 'en-US', volume: 0.8, sfxEnabled: true, animationsEnabled: true,
    captionsEnabled: true, zhAssist: 'initial', dailyReminderEnabled: true, studyReminderMinutes: 10,
    dailySoftLimitMinutes: 15, highContrast: false, longerResponseTime: false, rewardAnimations: true,
    labelOnRetry: false, onboardingDone: false, openedUnits: [], openedLevels: [], updatedAt: 'x',
  },
  sessions: [], attempts: [], evidence: [], mastery: [], reviewSchedule: [], rewards: [],
});

const backup = (overrides: Partial<BackupFile> = {}): BackupFile => ({
  format: BACKUP_FORMAT,
  schemaVersion: BACKUP_SCHEMA_VERSION,
  exportedAt: '2026-12-18T00:00:00+08:00',
  appVersion: '0.2.0',
  profiles: [profileRow('profile_a')],
  ...overrides,
});

describe('validateBackup / migrateBackup（11.2.1 校验与版本）', () => {
  it('合法备份通过', () => {
    expect(validateBackup(backup()).ok).toBe(true);
    expect(migrateBackup(backup()).ok).toBe(true);
  });

  it('非对象 / 格式标识错误 → 拒绝并提示具体错误', () => {
    expect(validateBackup(null).ok).toBe(false);
    const r = validateBackup({ ...backup(), format: 'other-format' });
    expect(r.ok).toBe(false);
    expect(r.errors[0]).toContain('wordsprout-backup');
  });

  it('缺少 profiles / schemaVersion → 拒绝', () => {
    expect(validateBackup({ format: BACKUP_FORMAT, exportedAt: 'x' }).errors.length).toBeGreaterThan(0);
  });

  it('schemaVersion 高于当前 → 拒绝并提示更新应用', () => {
    const r = migrateBackup(backup({ schemaVersion: 99 }));
    expect(r.ok).toBe(false);
    expect(r.errors[0]).toContain('更新版本');
  });

  it('损坏 JSON 由调用方捕获（纯函数只处理结构）', () => {
    expect(() => validateBackup(undefined)).not.toThrow();
    expect(validateBackup(undefined).ok).toBe(false);
  });
});

describe('mergeByUpdatedAt（合并规则）', () => {
  it('同 id 取 updatedAt 较新者；不同 id 并集', () => {
    const local = [{ id: 'a', updatedAt: '2026-12-17T00:00:00Z' }, { id: 'b', updatedAt: '2026-12-18T00:00:00Z' }];
    const incoming = [{ id: 'a', updatedAt: '2026-12-18T00:00:00Z' }, { id: 'c', updatedAt: '2026-12-17T00:00:00Z' }];
    const merged = mergeByUpdatedAt(local, incoming);
    expect(merged.map((e) => e.id).sort()).toEqual(['a', 'b', 'c']);
    expect(merged.find((e) => e.id === 'a')?.updatedAt).toBe('2026-12-18T00:00:00Z');
  });

  it('证据按 id 去重（同 id 只保留一条）', () => {
    const local = [{ id: 'ev1', updatedAt: '2026-12-17T00:00:00Z' }];
    const incoming = [{ id: 'ev1', updatedAt: '2026-12-18T00:00:00Z' }];
    expect(mergeByUpdatedAt(local, incoming)).toHaveLength(1);
  });
});

describe('buildMergePreview / buildBackupFile / makeRestoreMetadata', () => {
  it('预览：新档案数与重叠档案正确', () => {
    const local = [{ profileId: 'profile_a', entities: { sessions: [], attempts: [], evidence: [], mastery: [], reviewSchedule: [], rewards: [] } }];
    const b = backup({ profiles: [profileRow('profile_a'), profileRow('profile_b')] });
    const preview = buildMergePreview(local, b);
    expect(preview.newProfileCount).toBe(1);
    expect(preview.overlappingProfileIds).toEqual(['profile_a']);
  });

  it('导出文件结构与恢复元数据符合 11.2.1 格式', () => {
    const file = buildBackupFile([profileRow('profile_a')], '0.2.0', new Date('2026-12-18T10:00:00+08:00'));
    expect(file.format).toBe(BACKUP_FORMAT);
    expect(file.schemaVersion).toBe(BACKUP_SCHEMA_VERSION);
    expect(file.exportedAt).toContain('2026-12-18');
    const meta = makeRestoreMetadata('restore', 'merge', '0.2.0', file, new Date('2026-12-18T11:00:00+08:00'));
    expect(meta.source).toBe('restore');
    expect(meta.mode).toBe('merge');
    expect(meta.profileCount).toBe(1);
  });
});
