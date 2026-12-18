/**
 * 规则型复习调度（PRD 7.5.1 —— 纯函数，可单元测试；验收 A23）
 *
 * 间隔表（按掌握等级，配置化于 REVIEW_CONFIG）：
 * - 正在学习：基础 1 天 / 增量 0 / 上限 1
 * - 初步掌握：基础 3 天 / 增量 +2 / 上限 7
 * - 能够独立运用：基础 7 天 / 增量 +7 / 上限 30
 *
 * 结果调整（advanceSchedule）：
 * - 答错或依赖提示：dueAt 重置次日、间隔回退该等级基础值、难度降一级
 * - 间隔后遗忘（到期复查错误）：等级降一级、间隔回退（重新进入短间隔）、难度降一级
 * - 连续 3 次独立正确：按增量延长间隔（不超过上限）
 *
 * 每日清单（buildReviewPlan）：
 * 1. 筛选 dueAt <= now；2. 遗忘风险排序（等级低 > 距上次久 > 错误多）；
 * 3. 每日上限 3–5 项；4. 题型分配避开上次题型、优先匹配薄弱能力。
 */
import type { Difficulty, GCode, MasteryLevel, Skill } from '@/data/entities';

export interface ReviewConfig {
  baseIntervalDays: Record<MasteryLevel, number>;
  incrementDays: Record<MasteryLevel, number>;
  maxIntervalDays: Record<MasteryLevel, number>;
  /** 每日复习数量上限（PRD 7.5.1：3–5） */
  dailyLimit: number;
  /** 答错/依赖提示时难度降级步数 */
  difficultyStepDown: number;
}

export const REVIEW_CONFIG: ReviewConfig = {
  baseIntervalDays: { untouched: 1, learning: 1, emerging: 3, independent: 7 },
  incrementDays: { untouched: 0, learning: 0, emerging: 2, independent: 7 },
  maxIntervalDays: { untouched: 1, learning: 1, emerging: 7, independent: 30 },
  dailyLimit: 3,
  difficultyStepDown: 1,
};

/** 复习候选：一个到期的知识点 */
export interface ReviewCandidate {
  knowledgePointId: string;
  dueAt: string;
  intervalDays: number;
  difficultyLevel: Difficulty;
  lastActivityType: GCode | null;
  consecutiveCorrect: number;
  masteryLevel: MasteryLevel;
  /** 历史错误次数（来自证据统计，用于风险排序） */
  mistakeCount: number;
  /** 最近一次活动时间（null = 从未活动，视为最久） */
  lastActivityAt: string | null;
  /** 可选的复习题型（该知识点在课程中出现过的 G 编号） */
  availableTypes: readonly (GCode | string)[];
}

export interface ReviewItem {
  knowledgePointId: string;
  dueAt: string;
  activityType: GCode | string;
  difficultyLevel: Difficulty;
}

/** 掌握等级的风险权重：等级低优先复习 */
const LEVEL_RISK: Record<MasteryLevel, number> = { untouched: 0, learning: 1, emerging: 2, independent: 3 };

/** 薄弱能力 → 题型亲和顺序（PRD 7.5 示例：听音找字母弱推 G03、blending 弱推 G07 等） */
const SKILL_TYPE_AFFINITY: Record<Skill, readonly string[]> = {
  listening: ['G01', 'G11'],
  speaking: ['G10'],
  phonological: ['G05', 'G06', 'G08'],
  phonics: ['G03', 'G07', 'G04'],
  reading: ['G02', 'G09'],
  languageUse: ['G10', 'G11'],
};

/**
 * 每日复习清单生成（PRD 7.5.1 规则 1–4）
 * @param candidates 全部知识点（含未到期；函数内过滤）
 * @param skillOf (kp → 薄弱能力) 供题型匹配
 * @param config 复习配置（默认 REVIEW_CONFIG）
 * @param now 当前时间（测试注入，跨天以自然日计）
 */
export function buildReviewPlan(
  candidates: readonly ReviewCandidate[],
  skillOf: (knowledgePointId: string) => Skill,
  config: ReviewConfig = REVIEW_CONFIG,
  now: Date = new Date(),
): ReviewItem[] {
  const nowMs = now.getTime();
  const due = candidates.filter((c) => Date.parse(c.dueAt) <= nowMs);

  // 遗忘风险排序：等级低 > 距上次复查久 > 历史错误多（确定性：并列按知识点 ID）
  const sorted = due
    .slice()
    .sort((a, b) => {
      const riskA = LEVEL_RISK[a.masteryLevel] ?? 9;
      const riskB = LEVEL_RISK[b.masteryLevel] ?? 9;
      if (riskA !== riskB) return riskA - riskB;
      const lastA = a.lastActivityAt ? Date.parse(a.lastActivityAt) : 0;
      const lastB = b.lastActivityAt ? Date.parse(b.lastActivityAt) : 0;
      if (lastA !== lastB) return lastA - lastB;
      if (a.mistakeCount !== b.mistakeCount) return b.mistakeCount - a.mistakeCount;
      return a.knowledgePointId.localeCompare(b.knowledgePointId);
    })
    .slice(0, config.dailyLimit);

  // 题型分配：避开上次题型，优先匹配薄弱能力（规则 4）
  return sorted.map((c) => ({
    knowledgePointId: c.knowledgePointId,
    dueAt: c.dueAt,
    activityType: pickReviewType(skillOf(c.knowledgePointId), c.lastActivityType, c.availableTypes),
    difficultyLevel: c.difficultyLevel,
  }));
}

/** 题型选择：能力亲和顺序 ∩ 可用题型；排除上次题型；无匹配则取可用首项（纯函数） */
export function pickReviewType(
  skill: Skill,
  lastActivityType: GCode | string | null,
  availableTypes: readonly (GCode | string)[],
): GCode | string {
  const available = [...new Set(availableTypes)];
  if (available.length === 0) return lastActivityType ?? 'G01';
  const affinity = SKILL_TYPE_AFFINITY[skill] ?? [];
  const byAffinity = affinity.filter((g) => available.includes(g) && g !== lastActivityType);
  if (byAffinity.length > 0) return byAffinity[0];
  const others = available.filter((g) => g !== lastActivityType);
  if (others.length > 0) return others[0];
  return available[0];
}

export interface ReviewResult {
  correct: boolean;
  independent: boolean;
}

export interface ScheduleAdvance {
  dueAt: string;
  intervalDays: number;
  difficultyLevel: Difficulty;
  consecutiveCorrect: number;
}

/** 结果 → 加天数（天数按自然日计算，时间保留为 now 的同刻） */
function addDays(now: Date, days: number): string {
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

/**
 * 复习完成后的调度推进（PRD 7.5.1 结果调整，纯函数）
 * @param prev 当前调度（intervalDays / difficultyLevel / consecutiveCorrect）
 * @param masteryLevel 重算后的掌握等级（证据重算结果，7.5.1：写回参与 7.2.1 重算；
 *   到期复查错误经 7.2.1 自然降级，此处按新等级取短间隔 = “重新进入短间隔”）
 * @param result 本次复习结果
 */
export function advanceSchedule(
  prev: { intervalDays: number; difficultyLevel: Difficulty; consecutiveCorrect: number },
  masteryLevel: MasteryLevel,
  result: ReviewResult,
  config: ReviewConfig = REVIEW_CONFIG,
  now: Date = new Date(),
): ScheduleAdvance {
  const level = masteryLevel === 'untouched' ? 'learning' : masteryLevel;
  if (!result.correct) {
    // 答错 / 间隔后遗忘：次日复查、基础间隔（短间隔）、难度降一级、重置连对
    return {
      dueAt: addDays(now, 1),
      intervalDays: config.baseIntervalDays[level],
      difficultyLevel: Math.max(1, prev.difficultyLevel - config.difficultyStepDown) as Difficulty,
      consecutiveCorrect: 0,
    };
  }
  if (!result.independent) {
    // 依赖提示答对：次日复查、基础间隔、难度降一级
    return {
      dueAt: addDays(now, 1),
      intervalDays: config.baseIntervalDays[level],
      difficultyLevel: Math.max(1, prev.difficultyLevel - config.difficultyStepDown) as Difficulty,
      consecutiveCorrect: 0,
    };
  }
  // 独立正确：连续 3 次后按增量延长间隔（不超过上限）
  const consecutive = prev.consecutiveCorrect + 1;
  const increment = consecutive >= 3 ? config.incrementDays[level] : 0;
  const interval = Math.min(prev.intervalDays + increment, config.maxIntervalDays[level]);
  return {
    dueAt: addDays(now, interval),
    intervalDays: interval,
    difficultyLevel: prev.difficultyLevel,
    consecutiveCorrect: consecutive,
  };
}
