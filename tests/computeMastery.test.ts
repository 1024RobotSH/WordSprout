/**
 * 掌握等级判定（PRD 7.2.1 / 验收 A22）—— 纯函数单元测试
 * 覆盖：无证据 / 单条 / 跨题型 24h / 7 天复查 / 最近复查错误降级 /
 * 连续依赖提示保持 / 独立正确率不足保持 / 口语家长标记映射。
 */
import { describe, expect, it } from 'vitest';
import { computeMastery, computeSpeakingMastery, type MasteryEvidence, type SpeakingLevel } from '@/services/progress/computeMastery';

const t = (day: number, hour = 10): string => new Date(2026, 11, day, hour, 0, 0).toISOString();

const ev = (overrides: Partial<MasteryEvidence>): MasteryEvidence => ({
  timestamp: t(1),
  result: 'correct',
  independent: true,
  usedHint: false,
  activityType: 'G01',
  ...overrides,
});

describe('computeMastery（PRD 7.2.1）', () => {
  it('无证据 → 尚未接触', () => {
    expect(computeMastery([])).toBe('untouched');
  });

  it('仅 1 条证据 → 正在学习（证据不足不做推断升级）', () => {
    expect(computeMastery([ev({})])).toBe('learning');
  });

  it('独立正确 ≥2 次 + 2 种题型 + 24h 间隔 → 初步掌握', () => {
    const evidence = [
      ev({ activityType: 'G01', timestamp: t(1) }),
      ev({ activityType: 'G02', timestamp: t(2) }),
    ];
    expect(computeMastery(evidence)).toBe('emerging');
  });

  it('不足 24h 间隔 → 保持学习', () => {
    const evidence = [
      ev({ activityType: 'G01', timestamp: t(1, 10) }),
      ev({ activityType: 'G02', timestamp: t(1, 12) }),
    ];
    expect(computeMastery(evidence)).toBe('learning');
  });

  it('同一种题型（同一 G 编号）→ 保持学习', () => {
    const evidence = [
      ev({ activityType: 'G01', timestamp: t(1) }),
      ev({ activityType: 'G01', timestamp: t(2) }),
    ];
    expect(computeMastery(evidence)).toBe('learning');
  });

  it('依赖提示的正确不计入独立次数 → 保持学习', () => {
    const evidence = [
      ev({ activityType: 'G01', timestamp: t(1) }),
      ev({ activityType: 'G02', timestamp: t(2), independent: false, usedHint: true }),
    ];
    expect(computeMastery(evidence)).toBe('learning');
  });

  it('连续 2 次依赖提示 → 保持学习（即使此前独立正确）', () => {
    const evidence = [
      ev({ activityType: 'G01', timestamp: t(1) }),
      ev({ activityType: 'G02', timestamp: t(2), independent: false, usedHint: true }),
      ev({ activityType: 'G03', timestamp: t(3), independent: false, usedHint: true }),
    ];
    expect(computeMastery(evidence)).toBe('learning');
  });

  it('近 5 次独立正确 ≥4 + 3 种题型 + 7 天复查 → 独立运用', () => {
    const evidence = [
      ev({ activityType: 'G01', timestamp: t(1) }),
      ev({ activityType: 'G02', timestamp: t(2) }),
      ev({ activityType: 'G03', timestamp: t(3) }),
      ev({ activityType: 'G01', timestamp: t(4) }),
      ev({ activityType: 'G02', timestamp: t(9) }), // 7 天后的复查仍正确
    ];
    expect(computeMastery(evidence)).toBe('independent');
  });

  it('最近一次复查错误 → 从独立运用降回初步掌握', () => {
    const evidence = [
      ev({ activityType: 'G01', timestamp: t(1) }),
      ev({ activityType: 'G02', timestamp: t(2) }),
      ev({ activityType: 'G03', timestamp: t(3) }),
      ev({ activityType: 'G01', timestamp: t(4) }),
      ev({ activityType: 'G02', timestamp: t(9) }),
      ev({ activityType: 'G03', timestamp: t(10), result: 'incorrect', independent: false }),
    ];
    expect(computeMastery(evidence)).toBe('emerging');
  });

  it('错误较多（独立正确率 <50%）→ 保持学习', () => {
    const evidence = [
      ev({ activityType: 'G01', timestamp: t(1) }),
      ev({ activityType: 'G02', timestamp: t(2), result: 'incorrect', independent: false }),
      ev({ activityType: 'G03', timestamp: t(3), result: 'incorrect', independent: false }),
    ];
    expect(computeMastery(evidence)).toBe('learning');
  });

  it('跳过（skipped）不计入证据', () => {
    const evidence = [
      ev({ activityType: 'G01', timestamp: t(1) }),
      ev({ activityType: 'G01', timestamp: t(2), result: 'skipped' }),
    ];
    expect(computeMastery(evidence)).toBe('learning');
  });
});

describe('computeSpeakingMastery（PRD 8.6.1 家长标记映射）', () => {
  const mark = (level: SpeakingLevel, day: number): MasteryEvidence & { speakingLevel?: SpeakingLevel } => ({
    timestamp: t(day),
    result: 'correct',
    independent: level === 'phrase' || level === 'express',
    usedHint: false,
    activityType: 'G10',
    speakingLevel: level,
  });

  it('无标记 → 尚未接触', () => {
    expect(computeSpeakingMastery([])).toBe('untouched');
  });

  it('愿意模仿 → 正在学习', () => {
    expect(computeSpeakingMastery([mark('imitate', 1)])).toBe('learning');
  });

  it('能说单词 / 能说短语 → 初步掌握', () => {
    expect(computeSpeakingMastery([mark('word', 1)])).toBe('emerging');
    expect(computeSpeakingMastery([mark('phrase', 2)])).toBe('emerging');
  });

  it('能独立表达 → 独立运用', () => {
    expect(computeSpeakingMastery([mark('express', 1)])).toBe('independent');
  });

  it('按最新标记重算（降级）', () => {
    expect(computeSpeakingMastery([mark('express', 1), mark('word', 3)])).toBe('emerging');
  });
});
