/**
 * 本地数据库（IndexedDB via Dexie，PRD 10.2 / 10.9）
 * 全部学习数据保存在设备本地；所有按档案隔离的实体以 profileId 过滤（PRD 8.1.1 / 16.19）。
 * 结构迁移通过 Dexie version(n).upgrade() 管理（PRD 10.9）。
 */
import Dexie, { type EntityTable } from 'dexie';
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

export interface KvEntry {
  key: string;
  value: unknown;
}

export const DB_NAME = 'wordsprout';

export const db = new Dexie(DB_NAME) as Dexie & {
  profiles: EntityTable<ChildProfile, 'id'>;
  settings: EntityTable<AppSettings, 'id'>;
  sessions: EntityTable<LearningSession, 'id'>;
  attempts: EntityTable<ActivityAttempt, 'id'>;
  evidence: EntityTable<SkillEvidence, 'id'>;
  mastery: EntityTable<MasteryState, 'id'>;
  reviewSchedule: EntityTable<ReviewSchedule, 'id'>;
  rewards: EntityTable<RewardRecord, 'id'>;
  backupMeta: EntityTable<BackupMetadata, 'id'>;
  kv: EntityTable<KvEntry, 'key'>;
};

db.version(1).stores({
  profiles: 'id, updatedAt',
  settings: 'id, profileId',
  sessions: 'id, profileId, lessonId, completed, updatedAt',
  attempts: 'id, profileId, activityId, lessonId',
  evidence: 'id, profileId, knowledgePointId, skill, [knowledgePointId+skill]',
  mastery: 'id, profileId, knowledgePointId, skill, [knowledgePointId+skill]',
  reviewSchedule: 'id, profileId, dueAt',
  rewards: 'id, profileId, reason, dateKey',
  backupMeta: 'id, createdAt',
  kv: 'key',
});

/** 全局键（非档案数据，仅保存设备级状态） */
export const KV_KEYS = {
  currentProfileId: 'currentProfileId',
} as const;
