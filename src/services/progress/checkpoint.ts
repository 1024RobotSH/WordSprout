/**
 * 掌握检查点判定（PRD 8.2.1 规则 4 —— 纯函数，可单元测试）
 * 检查点通过 = 标记为 checkpoint 的核心知识点中，达到「初步掌握」及以上（emerging/independent）
 * 的比例 ≥ 80%。未通过时不强行推进：地图显示“待复习”，家长可手动开放。
 */
import type { MasteryLevel } from '@/data/entities';

export const CHECKPOINT_PASS_RATIO = 0.8;

export interface CheckpointMastery {
  knowledgePointId: string;
  /** 同一知识点按 (knowledgePointId, skill) 联合计；取该知识点已记录的最好等级 */
  level: MasteryLevel;
}

export interface CheckpointResult {
  passed: boolean;
  ratio: number;
  weakIds: string[];
}

export function isCheckpointLevel(level: MasteryLevel): boolean {
  return level === 'emerging' || level === 'independent';
}

/**
 * @param masteryStates 该 Level/Unit 相关知识点的最佳掌握状态
 * @param checkpointIds 该 Level/Unit 标记为 checkpoint 的知识点集合（课程数据）
 */
export function checkCheckpoint(
  masteryStates: readonly CheckpointMastery[],
  checkpointIds: readonly string[],
): CheckpointResult {
  if (checkpointIds.length === 0) {
    // 无检查点定义（骨架阶段）视为通过，避免锁定整个课程（PRD：检查点集合以课程数据为准）
    return { passed: true, ratio: 1, weakIds: [] };
  }
  const byId = new Map(masteryStates.map((m) => [m.knowledgePointId, m.level]));
  const strong = checkpointIds.filter((id) => isCheckpointLevel(byId.get(id) ?? 'untouched'));
  const ratio = strong.length / checkpointIds.length;
  const weakIds = checkpointIds.filter((id) => !isCheckpointLevel(byId.get(id) ?? 'untouched'));
  return { passed: ratio >= CHECKPOINT_PASS_RATIO, ratio, weakIds };
}
