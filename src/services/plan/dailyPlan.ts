/**
 * 今日学习计划（PRD 7.6 —— 本地纯函数，不接 AI、不联网）
 *
 * 规则：
 * 1. 复习优先：调用 buildReviewPlan（7.5.1）取当日到期复习项；存在时先复习
 * 2. 新课推荐：当前学习路径上第一个“已解锁且未完成”的 lesson（8.2.1，复用 findNextLesson）
 * 3. 完成度判断：当日完成 ≥1 节 lesson 或 ≥1 项复习任务，即“今日已学习”
 * 4. 时长保护：单日累计达到 dailySoftLimitMinutes 仅提示休息（不锁定、不扣奖励）
 * 5. 口语提示：满 7 天未复查的口语知识点数（speakingNudgeCount，8.6.1，不占复习上限）
 * 6. 确定性：相同输入与本地日期必然得到相同计划
 */
import type { LearningSession } from '@/data/entities';
import { findNextLesson, type LessonMeta, type LevelMeta, type UnitMeta, type UnlockContext } from '@/services/progress/unlock';
import type { ReviewItem } from '@/services/review/reviewPlanner';

export interface DailyPlanInput {
  levels: readonly LevelMeta[];
  units: readonly UnitMeta[];
  lessons: readonly LessonMeta[];
  ctx: UnlockContext;
  /** 当日已完成的 lesson 数 */
  completedToday: number;
  /** 到期复习项数（未传 reviewItems 时的计数回退） */
  dueReviewCount: number;
  /** 到期复习项明细（7.5.1 buildReviewPlan 输出；缺失时按 dueReviewCount 计） */
  reviewItems?: readonly ReviewItem[];
  /** 当日已完成的复习任务数（“今日已学习”判定，7.6 规则 3） */
  completedReviewToday?: number;
  /** 今日累计学习分钟（来自 LearningSession） */
  todayMinutes: number;
  /** 单日软上限（AppSettings.dailySoftLimitMinutes） */
  dailySoftLimitMinutes: number;
  /** 最近一次未完成会话（断点恢复，PRD 8.1.1） */
  resumeSession: LearningSession | null;
  /** 满 7 天未复查的口语知识点数（8.6.1 轻提示，不计入复习上限） */
  speakingNudgeCount?: number;
}

export interface DailyPlan {
  reviewCount: number;
  /** 到期复习项明细（排序后；空数组 = 今日无复习） */
  reviewItems: ReviewItem[];
  nextLessonId: string | null;
  resumeLessonId: string | null;
  resumeActivityIndex: number;
  completedToday: number;
  completedReviewToday: number;
  todayMinutes: number;
  /** 是否达到单日软上限（仅提示休息，不锁定，PRD 7.6 规则 4） */
  reachedSoftLimit: boolean;
  /** 当日是否已学习（≥1 课或 ≥1 项复习完成，用于 8.5.1“坚持小芽”） */
  studiedToday: boolean;
  /** 满 7 天未复查的口语知识点数（8.6.1） */
  speakingNudgeCount: number;
}

export function buildDailyPlan(input: DailyPlanInput): DailyPlan {
  const next = findNextLesson(input.levels, input.units, input.lessons, input.ctx);
  // 断点恢复只针对未完成会话（PRD 8.1.1：恢复最近一个未完成会话）
  const resume = input.resumeSession?.resumePoint && !input.resumeSession.completed ? input.resumeSession : null;
  const reviewItems = input.reviewItems ? [...input.reviewItems] : [];
  const completedReviewToday = input.completedReviewToday ?? 0;
  return {
    reviewCount: reviewItems.length > 0 ? reviewItems.length : input.dueReviewCount,
    reviewItems,
    nextLessonId: next?.lessonId ?? null,
    resumeLessonId: resume?.lessonId ?? null,
    resumeActivityIndex: resume?.resumePoint?.activityIndex ?? 0,
    completedToday: input.completedToday,
    completedReviewToday,
    todayMinutes: input.todayMinutes,
    reachedSoftLimit: input.todayMinutes >= input.dailySoftLimitMinutes,
    studiedToday: input.completedToday > 0 || completedReviewToday > 0,
    speakingNudgeCount: input.speakingNudgeCount ?? 0,
  };
}
