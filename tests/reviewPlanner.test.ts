/**
 * 复习调度（PRD 7.5.1 / 验收 A23）—— 纯函数单元测试
 * 覆盖五类场景：跨天、降级（遗忘）、连续正确延长、每日上限、题型去重（避开上次题型）。
 */
import { describe, expect, it } from 'vitest';
import {
  advanceSchedule,
  buildReviewPlan,
  pickReviewType,
  REVIEW_CONFIG,
  type ReviewCandidate,
} from '@/services/review/reviewPlanner';

const iso = (day: number, hour = 10): string => new Date(2026, 11, day, hour, 0, 0).toISOString();

const cand = (overrides: Partial<ReviewCandidate>): ReviewCandidate => ({
  knowledgePointId: 'kp:letter.s.sound',
  dueAt: iso(1),
  intervalDays: 1,
  difficultyLevel: 1,
  lastActivityType: 'G03',
  consecutiveCorrect: 0,
  masteryLevel: 'learning',
  mistakeCount: 0,
  lastActivityAt: iso(1, 9),
  availableTypes: ['G03', 'G04', 'G01'],
  ...overrides,
});

const skillOf = (): 'phonics' => 'phonics';

describe('buildReviewPlan（7.5.1 每日清单）', () => {
  it('未到期不入选', () => {
    const items = buildReviewPlan([cand({ dueAt: iso(2) })], skillOf, REVIEW_CONFIG, new Date(iso(1)));
    expect(items).toEqual([]);
  });

  it('到期入选并按薄弱能力选题型、避开上次题型', () => {
    const items = buildReviewPlan(
      [cand({ dueAt: iso(1), lastActivityType: 'G03' })],
      skillOf,
      REVIEW_CONFIG,
      new Date(iso(1, 11)),
    );
    expect(items).toHaveLength(1);
    expect(items[0].knowledgePointId).toBe('kp:letter.s.sound');
    // phonics 亲和顺序 G03 > G07 > G04；避开上次 G03 → G04
    expect(items[0].activityType).toBe('G04');
  });

  it('风险排序：等级低优先，其次距上次久，再次错误多', () => {
    const items = buildReviewPlan(
      [
        cand({ knowledgePointId: 'kp:b', masteryLevel: 'independent', dueAt: iso(1) }),
        cand({ knowledgePointId: 'kp:a', masteryLevel: 'learning', dueAt: iso(1), lastActivityAt: iso(1, 9) }),
        cand({ knowledgePointId: 'kp:c', masteryLevel: 'learning', dueAt: iso(1), lastActivityAt: iso(0, 9), mistakeCount: 5 }),
        cand({ knowledgePointId: 'kp:d', masteryLevel: 'learning', dueAt: iso(1), lastActivityAt: iso(0, 9), mistakeCount: 1 }),
      ],
      skillOf,
      REVIEW_CONFIG,
      new Date(iso(1, 11)),
    );
    // learning 组内：c/d 距上次同样久 → 错误多者 c 在前；a 最近 → 最后；b 等级高 → 超出每日上限顺延
    expect(items.map((i) => i.knowledgePointId)).toEqual(['kp:c', 'kp:d', 'kp:a']);
  });

  it('每日上限：超出部分顺延（不入当日清单）', () => {
    const many = Array.from({ length: 8 }, (_, i) =>
      cand({ knowledgePointId: `kp:x${i}`, dueAt: iso(1), masteryLevel: 'learning' }),
    );
    const items = buildReviewPlan(many, skillOf, REVIEW_CONFIG, new Date(iso(1, 11)));
    expect(items).toHaveLength(REVIEW_CONFIG.dailyLimit);
  });

  it('确定性：相同输入与日期得到相同清单', () => {
    const input = [
      cand({ knowledgePointId: 'kp:a', dueAt: iso(1), mistakeCount: 3 }),
      cand({ knowledgePointId: 'kp:b', dueAt: iso(1), mistakeCount: 1 }),
    ];
    const a = buildReviewPlan(input, skillOf, REVIEW_CONFIG, new Date(iso(1, 11)));
    const b = buildReviewPlan(input, skillOf, REVIEW_CONFIG, new Date(iso(1, 11)));
    expect(a).toEqual(b);
  });
});

describe('pickReviewType（题型去重）', () => {
  it('避开上次题型并按亲和顺序选择', () => {
    expect(pickReviewType('phonics', 'G03', ['G01', 'G03', 'G04'])).toBe('G04');
  });

  it('无亲和匹配时取可用首项（排除上次）', () => {
    expect(pickReviewType('reading', 'G02', ['G02', 'G05'])).toBe('G05');
  });

  it('仅剩上次题型时复用', () => {
    expect(pickReviewType('phonics', 'G03', ['G03'])).toBe('G03');
  });
});

describe('advanceSchedule（7.5.1 结果调整）', () => {
  const prev = { intervalDays: 3, difficultyLevel: 2 as const, consecutiveCorrect: 1 };
  const now = new Date(iso(5));

  it('独立正确：连对未满 3 次不延长', () => {
    const next = advanceSchedule(prev, 'emerging', { correct: true, independent: true }, REVIEW_CONFIG, now);
    expect(next.consecutiveCorrect).toBe(2);
    expect(next.intervalDays).toBe(3);
    expect(next.dueAt).toBe(iso(8));
  });

  it('连续 3 次独立正确：按增量延长（不超上限）', () => {
    const next = advanceSchedule({ ...prev, consecutiveCorrect: 2, intervalDays: 5 }, 'emerging', { correct: true, independent: true }, REVIEW_CONFIG, now);
    expect(next.consecutiveCorrect).toBe(3);
    expect(next.intervalDays).toBe(7); // 5 + 2 = 7（上限 7）
    expect(next.dueAt).toBe(iso(12));
  });

  it('依赖提示答对：次日复查、基础间隔、难度降一级', () => {
    const next = advanceSchedule(prev, 'emerging', { correct: true, independent: false }, REVIEW_CONFIG, now);
    expect(next.dueAt).toBe(iso(6));
    expect(next.intervalDays).toBe(3); // emerging 基础间隔
    expect(next.difficultyLevel).toBe(1);
    expect(next.consecutiveCorrect).toBe(0);
  });

  it('答错（间隔后遗忘）：次日复查、新等级基础间隔、难度降一级、连对清零', () => {
    const next = advanceSchedule({ ...prev, intervalDays: 7, difficultyLevel: 2 }, 'emerging', { correct: false, independent: false }, REVIEW_CONFIG, now);
    expect(next.dueAt).toBe(iso(6));
    expect(next.intervalDays).toBe(3);
    expect(next.difficultyLevel).toBe(1);
    expect(next.consecutiveCorrect).toBe(0);
  });

  it('跨天：dueAt 以自然日推进（now 时刻保留）', () => {
    const next = advanceSchedule(prev, 'learning', { correct: false, independent: false }, REVIEW_CONFIG, now);
    expect(next.dueAt).toBe(iso(6));
  });

  it('难度不低于 1', () => {
    const next = advanceSchedule({ ...prev, difficultyLevel: 1 }, 'learning', { correct: false, independent: false }, REVIEW_CONFIG, now);
    expect(next.difficultyLevel).toBe(1);
  });
});
