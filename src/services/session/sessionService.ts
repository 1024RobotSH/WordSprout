/**
 * 学习会话管理（PRD 8.1.1 断点恢复 / 10.4.1 LearningSession）
 * - 进入课程创建会话；每次进入课程、步骤切换、切后台时写入 resumePoint（活动级）
 * - 完成时写 completed/endedAt 并清除断点；已作答活动不重复计分（Phase 3 接入）
 * - 课程包版本校验：courseVersion 变更时断点失效，回退到首步骤
 */
import type { LearningSession } from '@/data/entities';
import { course } from '@/services/courseData';
import { db } from '@/services/storage/db';

const nowIso = () => new Date().toISOString();

/** 找到当前档案该课的未完成会话（无则创建） */
export async function ensureSession(profileId: string, lessonId: string): Promise<LearningSession> {
  const latest = await db.sessions
    .where('profileId')
    .equals(profileId)
    .and((s) => s.lessonId === lessonId && s.completed === false)
    .reverse()
    .sortBy('updatedAt');
  const valid = latest.find((s) => s.courseVersion === course.version);
  if (valid) return valid;

  const session: LearningSession = {
    id: `session_${profileId}_${lessonId}_${Date.now()}`,
    lessonId,
    courseVersion: course.version,
    profileId,
    startedAt: nowIso(),
    endedAt: null,
    completed: false,
    resumePoint: null,
    updatedAt: nowIso(),
  };
  await db.sessions.add(session);
  return session;
}

/** 写入断点（步骤切换/切页/切后台时调用） */
export async function saveResumePoint(
  sessionId: string,
  resumePoint: { activityIndex: number; step: string },
): Promise<void> {
  await db.sessions.update(sessionId, { resumePoint, updatedAt: nowIso() });
}

/** 完成课程：写完成状态并清除断点（重试不重复计分由奖励去重保证） */
export async function completeSession(sessionId: string): Promise<void> {
  await db.sessions.update(sessionId, {
    completed: true,
    endedAt: nowIso(),
    resumePoint: null,
    updatedAt: nowIso(),
  });
}

/** 恢复点版本校验（PRD 8.1.1）：版本不一致 → 从头开始 */
export function isValidResume(session: LearningSession | null | undefined): session is LearningSession {
  return session !== null && session !== undefined && session.courseVersion === course.version;
}
