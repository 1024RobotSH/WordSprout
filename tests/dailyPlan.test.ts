/**
 * 今日学习计划（PRD 7.6 规则 2/3/4/6）—— 纯函数单元测试
 * 覆盖：无复习有新课 / 有复习有新课 / 当日已完成 / 达到时长上限 四类场景。
 */
import { describe, expect, it } from 'vitest';
import { buildDailyPlan, type DailyPlanInput } from '@/services/plan/dailyPlan';
import type { LevelMeta, LessonMeta, UnitMeta } from '@/services/progress/unlock';
import type { LearningSession } from '@/data/entities';

const LEVELS: LevelMeta[] = [
  { id: 'L0', level: 0, checkpointIds: [] },
  { id: 'L1', level: 1, checkpointIds: [] },
];
const UNITS: UnitMeta[] = [
  { id: 'u0-1', level: 0, order: 1, lessonIds: ['l1', 'l2'], checkpointIds: [] },
];
const LESSONS: LessonMeta[] = [
  { lessonId: 'l1', unitId: 'u0-1', level: 0, order: 1 },
  { lessonId: 'l2', unitId: 'u0-1', level: 0, order: 2 },
];

const baseInput: Omit<DailyPlanInput, 'completedToday' | 'dueReviewCount' | 'todayMinutes' | 'resumeSession'> = {
  levels: LEVELS,
  units: UNITS,
  lessons: LESSONS,
  ctx: { completedLessonIds: new Set(), masteryStates: [], openedUnits: [] },
  dailySoftLimitMinutes: 15,
};

const session = (lessonId: string, completed: boolean, withResume: boolean): LearningSession => ({
  id: `s_${lessonId}`,
  lessonId,
  courseVersion: '0.1.0',
  profileId: 'p1',
  startedAt: '2026-12-17T09:00:00+08:00',
  endedAt: completed ? '2026-12-17T09:10:00+08:00' : null,
  completed,
  resumePoint: withResume ? { activityIndex: 1, step: 'act2' } : null,
  updatedAt: '2026-12-17T09:05:00+08:00',
});

describe('buildDailyPlan', () => {
  it('无复习、有新课：推荐第一个未完成 lesson', () => {
    const plan = buildDailyPlan({
      ...baseInput,
      completedToday: 0,
      dueReviewCount: 0,
      todayMinutes: 0,
      resumeSession: null,
    });
    expect(plan.reviewCount).toBe(0);
    expect(plan.nextLessonId).toBe('l1');
    expect(plan.resumeLessonId).toBeNull();
  });

  it('有复习、有新课：复习计数保留，新课仍推荐（当日尚未完成复习则不算已学习）', () => {
    const plan = buildDailyPlan({
      ...baseInput,
      completedToday: 0,
      dueReviewCount: 3,
      completedReviewToday: 0,
      todayMinutes: 5,
      resumeSession: null,
    });
    expect(plan.reviewCount).toBe(3);
    expect(plan.nextLessonId).toBe('l1');
    expect(plan.studiedToday).toBe(false); // 7.6 规则 3：到期 ≠ 完成
  });

  it('当日完成 ≥1 项复习任务 → 今日已学习（无课完成也计入）', () => {
    const plan = buildDailyPlan({
      ...baseInput,
      completedToday: 0,
      dueReviewCount: 0,
      completedReviewToday: 1,
      todayMinutes: 4,
      resumeSession: null,
    });
    expect(plan.studiedToday).toBe(true);
  });

  it('口语轻提示：满 7 天未复查的口语知识点数透传（不计入复习上限）', () => {
    const plan = buildDailyPlan({
      ...baseInput,
      completedToday: 0,
      dueReviewCount: 0,
      todayMinutes: 0,
      resumeSession: null,
      speakingNudgeCount: 2,
    });
    expect(plan.speakingNudgeCount).toBe(2);
    expect(plan.reviewCount).toBe(0);
  });

  it('已完成 l1 后推荐 l2', () => {
    const plan = buildDailyPlan({
      ...baseInput,
      ctx: { ...baseInput.ctx, completedLessonIds: new Set(['l1']) },
      completedToday: 1,
      dueReviewCount: 0,
      todayMinutes: 8,
      resumeSession: null,
    });
    expect(plan.nextLessonId).toBe('l2');
    expect(plan.completedToday).toBe(1);
    expect(plan.studiedToday).toBe(true);
  });

  it('当日已达到软上限：仅标记 reachedSoftLimit，不阻断', () => {
    const plan = buildDailyPlan({
      ...baseInput,
      completedToday: 0,
      dueReviewCount: 0,
      todayMinutes: 15,
      resumeSession: null,
    });
    expect(plan.reachedSoftLimit).toBe(true);
    expect(plan.nextLessonId).toBe('l1'); // 软上限不锁定内容（PRD 7.6 规则 4）
  });

  it('未到软上限：reachedSoftLimit 为 false', () => {
    const plan = buildDailyPlan({
      ...baseInput,
      completedToday: 0,
      dueReviewCount: 0,
      todayMinutes: 14,
      resumeSession: null,
    });
    expect(plan.reachedSoftLimit).toBe(false);
  });

  it('存在断点会话：resume 指向该课程与活动序号', () => {
    const plan = buildDailyPlan({
      ...baseInput,
      completedToday: 0,
      dueReviewCount: 0,
      todayMinutes: 2,
      resumeSession: session('l1', false, true),
    });
    expect(plan.resumeLessonId).toBe('l1');
    expect(plan.resumeActivityIndex).toBe(1);
  });

  it('已完成的会话不产生断点', () => {
    const plan = buildDailyPlan({
      ...baseInput,
      completedToday: 1,
      dueReviewCount: 0,
      todayMinutes: 10,
      resumeSession: session('l1', true, true),
    });
    expect(plan.resumeLessonId).toBeNull();
  });

  it('确定性：相同输入必然得到相同计划（PRD 7.6 规则 6）', () => {
    const make = () =>
      buildDailyPlan({ ...baseInput, completedToday: 0, dueReviewCount: 1, todayMinutes: 3, resumeSession: null });
    expect(make()).toEqual(make());
  });
});
