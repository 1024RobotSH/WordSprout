import { describe, expect, it } from 'vitest';
import { shuffledLowerOrder } from '@/features/activities/activities/upperLowerOrder';

const pairs = [
  { upper: 'N', lower: 'n' },
  { upper: 'P', lower: 'p' },
  { upper: 'T', lower: 't' },
];

describe('shuffledLowerOrder', () => {
  it('始终保留全部配对且顺序不与左侧一一对应', () => {
    for (let i = 0; i < 50; i++) {
      const order = shuffledLowerOrder(pairs);
      expect(order).toHaveLength(pairs.length);
      expect(new Set(order.map((p) => p.lower))).toEqual(new Set(['n', 'p', 't']));
      expect(order.some((p, idx) => p.lower !== pairs[idx].lower)).toBe(true);
    }
  });

  it('单个配对或空列表保持原样', () => {
    expect(shuffledLowerOrder([])).toEqual([]);
    expect(shuffledLowerOrder([pairs[0]])).toEqual([pairs[0]]);
  });
});
