/**
 * 掌握等级判定（PRD 7.2.1 —— 纯函数，可单元测试；验收 A22）
 *
 * 四级统一判据（每个 (knowledgePointId, skill) 独立计算，不合并总分）：
 * - 尚未接触 untouched：无有效证据
 * - 正在学习 learning：≥1 条有效证据，但不足以下两级
 * - 初步掌握 emerging：近 3 次活动中独立正确 ≥2 次，覆盖 ≥2 种活动类型，
 *   且至少 1 次在 24 小时后；独立正确率 ≥50% 且未连续 2 次依赖提示
 * - 能够独立运用 independent：近 5 次活动中独立正确 ≥4 次，覆盖 ≥3 种活动类型，
 *   间隔 ≥7 天的复查仍正确；最近一次复查错误即降回初步掌握
 *
 * 规则细节：
 * - “独立”= 未使用提示、未重播答案、首次作答即正确（5.4.1 的 independent 字段）
 * - 覆盖活动类型按 G 编号区分（同一 G 的不同题目算同一类型）
 * - 时间窗以本地日期为准；证据不足一律保持较低等级，不做推断升级
 * - 口语表达（skill=speaking）不参与自动判据，由 computeSpeakingMastery 按家长标记映射
 */
import type { AttemptResult, GCode, MasteryLevel } from '@/data/entities';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** 口语观察四级标记（PRD 8.6.1） */
export type SpeakingLevel = 'imitate' | 'word' | 'phrase' | 'express';

/** 判定所需的最小证据形状（SkillEvidence 的结构化子集） */
export interface MasteryEvidence {
  timestamp: string;
  result: AttemptResult;
  /** 独立作答（未提示、未重播答案、首次即对） */
  independent: boolean;
  usedHint: boolean;
  /** 活动 G 编号（题型覆盖计数） */
  activityType: GCode | string;
}

function sortedValid(evidence: readonly MasteryEvidence[]): MasteryEvidence[] {
  return evidence
    .filter((e) => e.result === 'correct' || e.result === 'incorrect')
    .slice()
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
}

function independentCorrect(arr: readonly MasteryEvidence[]): number {
  return arr.filter((e) => e.result === 'correct' && e.independent).length;
}

function typeCount(arr: readonly MasteryEvidence[]): number {
  return new Set(arr.map((e) => e.activityType)).size;
}

/** 窗口内是否至少 1 条（独立正确）证据距首条证据 ≥ 指定时长（间隔复查） */
function spacedReview(arr: readonly MasteryEvidence[], firstTs: number, ms: number): boolean {
  return arr.some((e) => e.result === 'correct' && Date.parse(e.timestamp) - firstTs >= ms);
}

/**
 * 自动掌握等级判定（PRD 7.2.1 表格的可计算实现）
 * @param evidence 该 (knowledgePointId, skill) 的全部有效证据
 * @param now 当前时间（测试注入）
 */
export function computeMastery(evidence: readonly MasteryEvidence[], now: Date = new Date()): MasteryLevel {
  void now; // 纯函数：判定只依赖证据内部的时间关系（时间窗均为相对间隔）
  const valid = sortedValid(evidence);
  if (valid.length === 0) return 'untouched';

  const firstTs = Date.parse(valid[0].timestamp);

  // 独立运用：近 5 次独立正确 ≥4、≥3 种题型、≥7 天复查仍正确；最近一次复查错误即降级
  const last5 = valid.slice(-5);
  const lastResult = valid[valid.length - 1].result;
  if (
    last5.length >= 5 &&
    lastResult === 'correct' &&
    independentCorrect(last5) >= 4 &&
    typeCount(last5) >= 3 &&
    spacedReview(last5, firstTs, 7 * DAY_MS)
  ) {
    return 'independent';
  }

  // 初步掌握：近 3 次独立正确 ≥2、≥2 种题型、≥24h 间隔、独立正确率 ≥50%、未连续 2 次依赖提示
  const last3 = valid.slice(-3);
  const ic3 = independentCorrect(last3);
  const rateOk = ic3 / last3.length >= 0.5;
  const hintRun = valid.length >= 2 && valid.slice(-2).every((e) => !e.independent);
  if (ic3 >= 2 && typeCount(last3) >= 2 && spacedReview(last3, firstTs, 24 * HOUR_MS) && rateOk && !hintRun) {
    return 'emerging';
  }

  return 'learning';
}

/**
 * 口语掌握等级（PRD 8.6.1）：不参与自动判据，直接按家长最新标记映射
 * 愿意模仿→learning；能说单词/能说短语→emerging；能独立表达→independent
 */
export function computeSpeakingMastery(
  evidence: readonly (MasteryEvidence & { speakingLevel?: SpeakingLevel })[],
): MasteryLevel {
  const marks = evidence
    .filter((e) => e.speakingLevel !== undefined)
    .slice()
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  if (marks.length === 0) return 'untouched';
  const latest = marks[marks.length - 1].speakingLevel as SpeakingLevel;
  switch (latest) {
    case 'imitate':
      return 'learning';
    case 'word':
    case 'phrase':
      return 'emerging';
    case 'express':
      return 'independent';
  }
}
