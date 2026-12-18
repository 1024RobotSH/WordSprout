/**
 * 奖励发放规则（PRD 8.5.1 / 验收 A31）—— 纯函数单元测试
 * 覆盖：发放值 / 通用去重（reason+objectId+dateKey）/ 跨天可再发 /
 * unit_complete 仅首次 / 星星汇总 / 与能力等级无关。
 */
import { describe, expect, it } from 'vitest';
import { awardStar, localDayKey, STAR_VALUES, totalStars } from '@/services/progress/rewards';
import type { RewardRecord } from '@/data/entities';

const DAY1 = new Date(2026, 11, 17, 10, 0, 0); // 2026-12-17 本地时间
const DAY2 = new Date(2026, 11, 18, 10, 0, 0);

const rec = (r: Partial<RewardRecord> & Pick<RewardRecord, 'reason' | 'objectId'>): RewardRecord => ({
  id: `id_${r.reason}_${r.objectId}_${r.dateKey ?? 'x'}`,
  profileId: 'p1',
  type: 'star',
  dateKey: '2026-12-17',
  awardedAt: DAY1.toISOString(),
  updatedAt: DAY1.toISOString(),
  ...r,
});

describe('awardStar（8.5.1 确定规则）', () => {
  it('完成一节课 +2：新事件发放记录', () => {
    const r = awardStar({ profileId: 'p1', reason: 'lesson_complete', objectId: 'l0-1-1', existing: [], now: DAY1 });
    expect(r).not.toBeNull();
    expect(r!.type).toBe('star');
    expect(r!.reason).toBe('lesson_complete');
    expect(r!.dateKey).toBe('2026-12-17');
    expect(STAR_VALUES.lesson_complete).toBe(2);
  });

  it('同日重复完成同一课：不重复发放（返回 null）', () => {
    const existing = [rec({ reason: 'lesson_complete', objectId: 'l0-1-1' })];
    const r = awardStar({ profileId: 'p1', reason: 'lesson_complete', objectId: 'l0-1-1', existing, now: DAY1 });
    expect(r).toBeNull();
  });

  it('次日再完成：可再次发放（跨天按本地自然日）', () => {
    const existing = [rec({ reason: 'lesson_complete', objectId: 'l0-1-1' })];
    const r = awardStar({ profileId: 'p1', reason: 'lesson_complete', objectId: 'l0-1-1', existing, now: DAY2 });
    expect(r).not.toBeNull();
    expect(r!.dateKey).toBe('2026-12-18');
  });

  it('不同课程同日各自发放（对象 ID 不同不去重）', () => {
    const existing = [rec({ reason: 'lesson_complete', objectId: 'l0-1-1' })];
    const r = awardStar({ profileId: 'p1', reason: 'lesson_complete', objectId: 'l0-1-2', existing, now: DAY1 });
    expect(r).not.toBeNull();
  });

  it('口语观察：每课程每天最多 1 次（同日同课去重）', () => {
    const existing = [rec({ reason: 'speaking_log', objectId: 'l0-1-1' })];
    expect(awardStar({ profileId: 'p1', reason: 'speaking_log', objectId: 'l0-1-1', existing, now: DAY1 })).toBeNull();
    expect(awardStar({ profileId: 'p1', reason: 'speaking_log', objectId: 'l0-1-2', existing, now: DAY1 })).not.toBeNull();
  });

  it('单元完成 +5：仅首次发放（跨天也不重复）', () => {
    const existing = [rec({ reason: 'unit_complete', objectId: 'u0-1' })];
    expect(awardStar({ profileId: 'p1', reason: 'unit_complete', objectId: 'u0-1', existing, now: DAY1 })).toBeNull();
    expect(awardStar({ profileId: 'p1', reason: 'unit_complete', objectId: 'u0-1', existing, now: DAY2 })).toBeNull();
    expect(awardStar({ profileId: 'p1', reason: 'unit_complete', objectId: 'u0-2', existing, now: DAY1 })).not.toBeNull();
  });

  it('未知 reason 抛错（枚举约束，禁止自由字符串）', () => {
    expect(() =>
      awardStar({ profileId: 'p1', reason: 'random_gift' as never, objectId: 'x', existing: [] }),
    ).toThrow();
  });
});

describe('totalStars（本地成功指标汇总）', () => {
  it('按规则表汇总；徽章不计星星；与正确率无关', () => {
    const rewards = [
      rec({ reason: 'lesson_complete', objectId: 'l1' }),
      rec({ reason: 'lesson_complete', objectId: 'l2' }),
      rec({ reason: 'review_complete', objectId: 'r1' }),
      rec({ reason: 'unit_complete', objectId: 'u1' }),
      rec({ reason: 'speaking_log', objectId: 'l1' }),
      rec({ reason: 'badge_award', objectId: 'b1', type: 'badge' }),
    ];
    expect(totalStars(rewards)).toBe(2 + 2 + 1 + 5 + 1);
  });
});

describe('localDayKey', () => {
  it('本地自然日 YYYY-MM-DD', () => {
    expect(localDayKey(DAY1)).toBe('2026-12-17');
    expect(localDayKey(DAY2)).toBe('2026-12-18');
  });
});
