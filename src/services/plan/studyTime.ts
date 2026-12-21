/**
 * 今日学习时长统计（本地自然日）
 *
 * 新会话：播放器按天累计有效学习毫秒数（session.studyByDay），只统计前台停留时间，
 * 切后台/离开课程/完成课程时写入，不会把未关闭会话无限累加到当前时刻。
 * 旧会话（没有 studyByDay）：用最后活动时间 updatedAt 估算，单次最多计 60 分钟，
 * 并合并重叠区间，避免多个未完成会话重复累计导致“今日 920 分钟”这类异常。
 */
import type { LearningSession } from '@/data/entities';
import { localDayKey } from '@/services/progress/rewards';

export const MAX_LEGACY_SESSION_MINUTES = 60;

type StudySession = Pick<LearningSession, 'startedAt' | 'endedAt' | 'updatedAt' | 'studyByDay'>;

interface Interval {
  start: number;
  end: number;
}

export function todayStudyMinutes(sessions: readonly StudySession[], now: Date = new Date()): number {
  const todayKey = localDayKey(now);
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const nowMs = Math.min(now.getTime(), dayEnd);
  let recordedMs = 0;
  const legacy: Interval[] = [];

  for (const s of sessions) {
    const dayMs = s.studyByDay?.[todayKey];
    if (typeof dayMs === 'number' && dayMs > 0) {
      recordedMs += dayMs;
      continue;
    }
    // 已有按日统计但没有今天记录：说明今天没学，不再用旧会话区间估算
    if (s.studyByDay) continue;

    // 兼容旧数据：只有已完成会话有可靠结束时间；未完成旧会话没有准确离开时间，
    // 不再用 updatedAt 估算，避免历史遗留数据把今日时长撑大
    if (!s.endedAt) continue;
    const start = Date.parse(s.startedAt);
    if (!Number.isFinite(start)) continue;
    const rawEnd = Date.parse(s.endedAt);
    const end = Number.isFinite(rawEnd) ? Math.min(rawEnd, start + MAX_LEGACY_SESSION_MINUTES * 60_000) : start;
    const from = Math.max(start, dayStart);
    const to = Math.min(end, nowMs);
    if (to > from) legacy.push({ start: from, end: to });
  }

  if (legacy.length > 0) {
    legacy.sort((a, b) => a.start - b.start || a.end - b.end);
    let curStart = legacy[0].start;
    let curEnd = legacy[0].end;
    for (let i = 1; i < legacy.length; i++) {
      const it = legacy[i];
      if (it.start <= curEnd) {
        curEnd = Math.max(curEnd, it.end);
      } else {
        recordedMs += curEnd - curStart;
        curStart = it.start;
        curEnd = it.end;
      }
    }
    recordedMs += curEnd - curStart;
  }

  return Math.round(recordedMs / 60_000);
}
