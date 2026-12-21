/**
 * 学习会话管理（PRD 8.1.1 断点恢复 / 10.4.1 LearningSession）
 * - 进入课程创建会话；每次进入课程、步骤切换、切后台时写入 resumePoint（活动级）
 * - 完成时写 completed/endedAt 并清除断点；已作答活动不重复计分
 * - 课程包版本校验：courseVersion 变更时断点失效，回退到首步骤
 */
import type { LearningSession } from '@/data/entities';
import { course } from '@/services/courseData';
import { db } from '@/services/storage/db';
import { localDayKey } from '@/services/progress/rewards';

const nowIso = () => new Date().toISOString();
/** 单次写入的学习时长上限（防止挂机/异常长停留把统计撑大） */
const MAX_STUDY_FLUSH_MS = 60 * 60_000;

/** 同一档案同一课程的并发初始化合并（避免 StrictMode 双执行/快速连点重复建会话） */
const pendingEnsure = new Map<string, Promise<LearningSession>>();

async function findLatestUnfinishedSession(profileId: string, lessonId: string): Promise<LearningSession | undefined> {
  const rows = await db.sessions
    .where('profileId')
    .equals(profileId)
    .and((s) => s.lessonId === lessonId && s.completed === false)
    .toArray();
  rows.sort((a, b) => String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')));
  return rows.find((s) => s.courseVersion === course.version);
}

async function createOrReuseSession(profileId: string, lessonId: string): Promise<LearningSession> {
  const valid = await findLatestUnfinishedSession(profileId, lessonId);
  if (valid) return valid;

  const now = new Date();
  const iso = now.toISOString();
  const session: LearningSession = {
    // 加随机后缀：即使同一毫秒并发创建也不会撞主键
    id: `session_${profileId}_${lessonId}_${now.getTime()}_${Math.random().toString(36).slice(2, 8)}`,
    lessonId,
    courseVersion: course.version,
    profileId,
    startedAt: iso,
    endedAt: null,
    completed: false,
    resumePoint: null,
    studyByDay: {},
    updatedAt: iso,
  };
  try {
    await db.sessions.add(session);
    return session;
  } catch (err) {
    // 极端并发（如多标签页同时进入同一课）撞主键时，回退读取已创建的会话
    const fallback = await findLatestUnfinishedSession(profileId, lessonId);
    if (fallback) return fallback;
    throw err;
  }
}

/** 找到当前档案该课的未完成会话（无则创建）；并发调用共享同一个 Promise */
export function ensureSession(profileId: string, lessonId: string): Promise<LearningSession> {
  const key = `${profileId}::${lessonId}`;
  const pending = pendingEnsure.get(key);
  if (pending) return pending;
  const task = createOrReuseSession(profileId, lessonId).finally(() => {
    pendingEnsure.delete(key);
  });
  pendingEnsure.set(key, task);
  return task;
}

/** 累加本次前台学习时长（按本地自然日归档；由播放器在切后台/离开/完成时调用） */
export async function addStudyTime(sessionId: string, elapsedMs: number, now: Date = new Date()): Promise<void> {
  const ms = Math.min(Math.max(0, Math.round(elapsedMs)), MAX_STUDY_FLUSH_MS);
  if (ms < 1000) return;
  const session = await db.sessions.get(sessionId);
  if (!session || session.completed) return;
  const day = localDayKey(now);
  const studyByDay = { ...(session.studyByDay ?? {}), [day]: (session.studyByDay?.[day] ?? 0) + ms };
  await db.sessions.update(sessionId, { studyByDay, updatedAt: now.toISOString() });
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
