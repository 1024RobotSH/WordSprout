/**
 * 今日学习计划（PRD 7.6 —— 本地纯函数，不接 AI、不联网）
 *
 * Phase 1 骨架实现：
 * - 复习项：由 7.5.1 buildReviewPlan 生成（Phase 5 实现），本阶段直接读取
 *   ReviewSchedule 中 dueAt <= now 的条目数。
 * - 新课推荐：当前学习路径上第一个“已解锁且未完成”的 lesson（规则 2，
 *   复用 findNextLesson 纯函数）。
 * 完整版（复习优先排序、时长保护、口语提示）在 Phase 5 与复习调度一并交付。
 */
import type { LearningSession } from '@/data/entities';
import { findNextLesson, type LessonMeta, type LevelMeta, type UnitMeta, type UnlockContext } from '@/services/progress/unlock';

export interface DailyPlanInput {
  levels: readonly LevelMeta[];
  units: readonly UnitMeta[];
  lessons: readonly LessonMeta[];
  ctx: UnlockContext;
  /** 当日已完成的 lesson 数（用于“今日已学习”判定） */
  completedToday: number;
  /** 到期复习项数（Phase 5 前恒为 reviewSchedule 中到期条数） */
  dueReviewCount: number;
  /** 今日累计学习分钟（来自 LearningSession） */
  todayMinutes: number;
  /** 单日软上限（AppSettings.dailySoftLimitMinutes） */
  dailySoftLimitMinutes: number;
  /** 最近一次未完成会话（断点恢复，PRD 8.1.1） */
  resumeSession: LearningSession | null;
}

export interface DailyPlan {
  reviewCount: number;
  nextLessonId: string | null;
  resumeLessonId: string | null;
  resumeActivityIndex: number;
  completedToday: number;
  todayMinutes: number;
  /** 是否达到单日软上限（仅提示休息，不锁定，PRD 7.6 规则 4） */
  reachedSoftLimit: boolean;
  /** 当日是否已学习（≥1 课或 ≥1 项复习，用于 8.5.1“坚持小芽”） */
  studiedToday: boolean;
}

export function buildDailyPlan(input: DailyPlanInput): DailyPlan {
  const next = findNextLesson(input.levels, input.units, input.lessons, input.ctx);
  // 断点恢复只针对未完成会话（PRD 8.1.1：恢复最近一个未完成会话）
  const resume = input.resumeSession?.resumePoint && !input.resumeSession.completed ? input.resumeSession : null;
  return {
    reviewCount: input.dueReviewCount,
    nextLessonId: next?.lessonId ?? null,
    resumeLessonId: resume?.lessonId ?? null,
    resumeActivityIndex: resume?.resumePoint?.activityIndex ?? 0,
    completedToday: input.completedToday,
    todayMinutes: input.todayMinutes,
    reachedSoftLimit: input.todayMinutes >= input.dailySoftLimitMinutes,
    studiedToday: input.completedToday > 0 || input.dueReviewCount > 0,
  };
}
