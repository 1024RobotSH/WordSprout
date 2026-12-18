/**
 * 复习调度服务（PRD 7.5.1 —— 编排层；判定与推进为纯函数 reviewPlanner.ts）
 * - touchSchedule：学习活动证据写入后更新调度统计（新知识点初始化次日复习）
 * - getDueReviewItems：到期清单（buildReviewPlan）+ 为每项解析具体课程活动
 * - completeReview：复习完成 → 推进调度（advanceSchedule）+ 发放 +1⭐（8.5.1 review_complete）
 * 口语知识点不进入复习调度（8.6.1）。
 */
import type { ActivityDefinition, Difficulty, GCode, ReviewSchedule, Skill } from '@/data/entities';
import { course, getKnowledgePoint } from '@/services/courseData';
import { db } from '@/services/storage/db';
import { recomputeMastery } from '@/services/progress/masteryService';
import { awardStar, STAR_VALUES, type AwardInput } from '@/services/progress/rewards';
import { advanceSchedule, buildReviewPlan, pickReviewType, REVIEW_CONFIG, type ReviewItem } from './reviewPlanner';

const nowIso = () => new Date().toISOString();

function scheduleId(profileId: string, knowledgePointId: string): string {
  return `rs_${profileId}_${knowledgePointId}`;
}

async function getSchedule(profileId: string, knowledgePointId: string): Promise<ReviewSchedule | undefined> {
  return db.reviewSchedule
    .where('profileId')
    .equals(profileId)
    .and((s) => s.knowledgePointId === knowledgePointId)
    .first();
}

/** 知识点在课程中出现过的题型（availableTypes） */
function availableTypesOf(knowledgePointId: string): GCode[] {
  const types = new Set<GCode>();
  for (const lesson of course.lessons) {
    for (const act of lesson.activities) {
      if (act.knowledgePointIds.includes(knowledgePointId)) types.add(act.gCode);
    }
  }
  return [...types];
}

/** 为复习项解析具体课程活动（题型优先；无完全匹配时取该知识点任意活动） */
export function findReviewActivity(knowledgePointId: string, activityType: GCode | string): ActivityDefinition | null {
  let fallback: ActivityDefinition | null = null;
  for (const lesson of course.lessons) {
    for (const act of lesson.activities) {
      if (!act.knowledgePointIds.includes(knowledgePointId)) continue;
      if (!fallback) fallback = act;
      if (act.gCode === activityType) return act;
    }
  }
  return fallback;
}

export interface DueReviewItem extends ReviewItem {
  skill: Skill;
  activity: ActivityDefinition | null;
}

/**
 * 学习活动证据写入后：初始化/更新调度统计（不推进间隔；推进在复习完成时）。
 * 口语证据（skill=speaking）不建调度（8.6.1）。
 */
export async function touchSchedule(
  profileId: string,
  knowledgePointId: string,
  activityType: GCode | string,
  wrongCount: number,
  now: Date = new Date(),
): Promise<void> {
  const kp = getKnowledgePoint(knowledgePointId);
  if (kp?.skill === 'speaking') return;
  const existing = await getSchedule(profileId, knowledgePointId);
  if (!existing) {
    const due = new Date(now);
    due.setDate(due.getDate() + 1);
    await db.reviewSchedule.add({
      id: scheduleId(profileId, knowledgePointId),
      profileId,
      knowledgePointId,
      dueAt: due.toISOString(),
      intervalDays: 1,
      difficultyLevel: 1,
      lastActivityType: activityType as GCode | null,
      consecutiveCorrect: 0,
      lastActivityAt: nowIso(),
      mistakeCount: wrongCount,
      updatedAt: nowIso(),
    });
    return;
  }
  await db.reviewSchedule.update(existing.id, {
    lastActivityAt: nowIso(),
    lastActivityType: activityType as GCode | null,
    mistakeCount: existing.mistakeCount + wrongCount,
    updatedAt: nowIso(),
  });
}

/** 到期复习清单（7.5.1 规则 1–4；口语知识点不参与） */
export async function getDueReviewItems(profileId: string, now: Date = new Date()): Promise<DueReviewItem[]> {
  const schedules = await db.reviewSchedule.where('profileId').equals(profileId).toArray();
  if (schedules.length === 0) return [];
  const masteryRows = await db.mastery.where('profileId').equals(profileId).toArray();
  const masteryOf = new Map(masteryRows.map((m) => [m.knowledgePointId, m.level]));

  const candidates = schedules.map((s) => {
    const kp = getKnowledgePoint(s.knowledgePointId);
    return {
      knowledgePointId: s.knowledgePointId,
      dueAt: s.dueAt,
      intervalDays: s.intervalDays,
      difficultyLevel: s.difficultyLevel as Difficulty,
      lastActivityType: s.lastActivityType,
      consecutiveCorrect: s.consecutiveCorrect,
      masteryLevel: masteryOf.get(s.knowledgePointId) ?? 'learning',
      mistakeCount: s.mistakeCount,
      lastActivityAt: s.lastActivityAt,
      availableTypes: availableTypesOf(s.knowledgePointId),
      _kp: kp,
    };
  });

  const items = buildReviewPlan(
    candidates,
    (kpId) => (getKnowledgePoint(kpId)?.skill ?? 'listening') as Skill,
    REVIEW_CONFIG,
    now,
  );
  return items.map((item) => ({
    ...item,
    skill: (getKnowledgePoint(item.knowledgePointId)?.skill ?? 'listening') as Skill,
    activity: findReviewActivity(item.knowledgePointId, item.activityType),
  }));
}

/** 复习完成：推进调度 + 发放奖励（重学同天不重复计星，8.5.1 去重） */
export async function completeReview(
  profileId: string,
  knowledgePointId: string,
  result: { correct: boolean; independent: boolean },
  now: Date = new Date(),
): Promise<void> {
  const schedule = await getSchedule(profileId, knowledgePointId);
  if (!schedule) return;
  const kp = getKnowledgePoint(knowledgePointId);
  const skill = (kp?.skill ?? 'listening') as Skill;
  const masteryLevel = await recomputeMastery(profileId, knowledgePointId, skill);
  const advance = advanceSchedule(
    {
      intervalDays: schedule.intervalDays,
      difficultyLevel: schedule.difficultyLevel as Difficulty,
      consecutiveCorrect: schedule.consecutiveCorrect,
    },
    masteryLevel,
    result,
    REVIEW_CONFIG,
    now,
  );
  await db.reviewSchedule.update(schedule.id, {
    dueAt: advance.dueAt,
    intervalDays: advance.intervalDays,
    difficultyLevel: advance.difficultyLevel,
    consecutiveCorrect: advance.consecutiveCorrect,
    lastActivityAt: nowIso(),
    updatedAt: nowIso(),
  });

  // +1⭐（8.5.1 复习任务完成；同知识点同日去重）
  const existing = await db.rewards.where('profileId').equals(profileId).toArray();
  const record = awardStar({
    profileId,
    reason: 'review_complete',
    objectId: knowledgePointId,
    now,
    existing,
  } satisfies AwardInput);
  if (record) await db.rewards.add(record);
}

/** 供单测断言：复习奖励值（8.5.1） */
export const REVIEW_STAR = STAR_VALUES.review_complete;

/** 题型分配纯函数再导出（复习中心展示/测试用） */
export { pickReviewType, REVIEW_CONFIG };
