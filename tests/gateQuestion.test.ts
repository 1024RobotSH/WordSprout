/**
 * 家长验证门算术题（PRD 9.2 / UI 稿 S17）—— 纯函数单元测试
 * 要求：两位数进位加法 / 退位减法；答案 0–99；随机换题。
 */
import { describe, expect, it } from 'vitest';
import {
  generateBorrowSubtraction,
  generateCarryAddition,
  generateGateQuestion,
  isValidGateQuestion,
} from '@/services/gate/gateQuestion';

describe('进位加法题', () => {
  it('两个加数均为两位数且结果 ≤ 99', () => {
    for (let i = 0; i < 200; i++) {
      const q = generateCarryAddition();
      const [a, b] = q.text.split(' + ').map(Number);
      expect(a).toBeGreaterThanOrEqual(11);
      expect(b).toBeGreaterThanOrEqual(11);
      expect(a + b).toBeLessThanOrEqual(99);
      expect(a + b).toBe(q.answer);
    }
  });

  it('个位必须进位', () => {
    for (let i = 0; i < 100; i++) {
      const q = generateCarryAddition();
      const [a, b] = q.text.split(' + ').map(Number);
      expect((a % 10) + (b % 10)).toBeGreaterThanOrEqual(10);
    }
  });
});

describe('退位减法题', () => {
  it('被减数、减数均为两位数，差为两位数', () => {
    for (let i = 0; i < 200; i++) {
      const q = generateBorrowSubtraction();
      const [a, b] = q.text.split(' − ').map(Number);
      expect(a).toBeGreaterThanOrEqual(20);
      expect(b).toBeGreaterThanOrEqual(11);
      expect(a - b).toBe(q.answer);
      expect(a - b).toBeGreaterThanOrEqual(10);
    }
  });

  it('个位必须退位', () => {
    for (let i = 0; i < 100; i++) {
      const q = generateBorrowSubtraction();
      const [a, b] = q.text.split(' − ').map(Number);
      expect(a % 10).toBeLessThan(b % 10);
    }
  });
});

describe('随机换题与防御性校验', () => {
  it('随机序列下连续两题不重复（LCG 可复现随机源）', () => {
    // 注意：恒定随机源会让 generateCarryAddition/BorrowSubtraction 的重试循环死循环，
    // 必须使用能产生变化序列的随机源
    let seed = 7;
    const lcg = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };
    const q1 = generateGateQuestion(lcg);
    const q2 = generateGateQuestion(lcg);
    expect(q1.text).not.toBe(q2.text);
    expect(isValidGateQuestion(q1)).toBe(true);
    expect(isValidGateQuestion(q2)).toBe(true);
  });

  it('生成的题目均通过 isValidGateQuestion', () => {
    for (let i = 0; i < 100; i++) {
      expect(isValidGateQuestion(generateGateQuestion())).toBe(true);
    }
  });

  it('非法题目被拒绝', () => {
    expect(isValidGateQuestion({ text: '10 + 5', answer: 15 })).toBe(false); // 不是两位数
    expect(isValidGateQuestion({ text: '50 + 50', answer: 99 })).toBe(false); // 答案错误
    expect(isValidGateQuestion({ text: '11 + 11', answer: 22 })).toBe(false); // 不进位
    expect(isValidGateQuestion({ text: '88 − 11', answer: 77 })).toBe(false); // 不退位
    expect(isValidGateQuestion({ text: '1 + 2', answer: 3 })).toBe(false); // 一位数
  });
});
