/**
 * 奖励发放（PRD 8.5.1 确定规则 —— 纯函数，可单元测试）
 * 奖励只记录努力与完成，不与能力等级、正确率挂钩；不因答错/漏学/退出扣除。
 * 去重（PRD 8.5.1 约束）：
 * - 通用：按 reason + objectId + dateKey（本地自然日）去重，重复事件不重复发放
 *   （lesson_complete 重试同日不额外计分；speaking_log 每课程每天最多 1 次）
 * - unit_complete：仅首次发放 —— 除通用去重外，同一 objectId 终身只发一次
 */
import type { RewardReason, RewardRecord, RewardType } from '@/data/entities';

export const STAR_VALUES: Readonly<Record<RewardReason, number>> = {
  lesson_complete: 2,
  review_complete: 1,
  unit_complete: 5,
  speaking_log: 1,
  badge_award: 0, // 徽章不计星星
};

/** 本地自然日 key：YYYY-MM-DD（PRD 7.2.1：跨天按设备本地自然日） */
export function localDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export interface AwardInput {
  profileId: string;
  reason: RewardReason;
  objectId: string;
  now?: Date;
  /** 该档案已有奖励（用于去重判定） */
  existing: readonly RewardRecord[];
  /** 记录 ID 生成器（可注入，测试用） */
  makeId?: () => string;
}

/**
 * 尝试发放一条星星奖励；重复事件返回 null（不重复发放）。
 */
export function awardStar(input: AwardInput): RewardRecord | null {
  if (!(input.reason in STAR_VALUES)) {
    throw new Error(`unknown reward reason: ${input.reason}`);
  }
  const now = input.now ?? new Date();
  const dateKey = localDayKey(now);

  // 通用去重：reason + objectId + dateKey（PRD 8.5.1）
  const dup = input.existing.some(
    (r) => r.reason === input.reason && r.objectId === input.objectId && r.dateKey === dateKey,
  );
  if (dup) return null;

  // unit_complete 仅首次发放（终身）
  if (input.reason === 'unit_complete') {
    const ever = input.existing.some((r) => r.reason === 'unit_complete' && r.objectId === input.objectId);
    if (ever) return null;
  }

  return {
    id: input.makeId ? input.makeId() : `reward_${input.reason}_${input.objectId}_${dateKey}_${Date.now()}`,
    profileId: input.profileId,
    type: 'star' satisfies RewardType,
    reason: input.reason,
    objectId: input.objectId,
    dateKey,
    awardedAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
}

/** 汇总星星总数（本地成功指标与首页/完成页展示） */
export function totalStars(rewards: readonly RewardRecord[]): number {
  return rewards.reduce((sum, r) => sum + (STAR_VALUES[r.reason] ?? 0), 0);
}
