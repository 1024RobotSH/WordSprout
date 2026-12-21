/**
 * 课程解锁与状态判定（PRD 8.2.1 / 完成即解锁补充规则）—— 纯函数单元测试
 * 覆盖：前一 Unit 全部课程完成解锁下一 Unit / 前一 Level 全部课程完成解锁下一 Level /
 * 检查点通过与家长手动开放仍可解锁 / findNextLesson 推进。
 */
import { describe, expect, it } from 'vitest';
import { course } from '@/services/courseData';
import {
  findNextLesson,
  getLevelStatus,
  getUnitStatus,
  isLevelUnlocked,
  isUnitUnlocked,
  type UnlockContext,
} from '@/services/progress/unlock';

const { levels, units, lessons } = course;

const ctxOf = (completed: string[], extra: Partial<UnlockContext> = {}): UnlockContext => ({
  completedLessonIds: new Set(completed),
  masteryStates: [],
  openedUnits: [],
  ...extra,
});

const unit = (id: string) => units.find((u) => u.id === id)!;
const level = (n: number) => levels.find((l) => l.level === n)!;
// 主线课程（不含词汇拓展单元，拓展单元不参与 Level 完成判定）
const l0LessonIds = units
  .filter((u) => u.level === 0 && !u.id.startsWith('u-ext-'))
  .flatMap((u) => u.lessonIds);

describe('isUnitUnlocked（完成前一单元即解锁）', () => {
  it('未完成任何课程：Unit 0.1 默认解锁，Unit 0.2 锁定', () => {
    const ctx = ctxOf([]);
    expect(isUnitUnlocked(unit('u0-1'), units, levels, ctx)).toBe(true);
    expect(isUnitUnlocked(unit('u0-2'), units, levels, ctx)).toBe(false);
  });

  it('前一单元只完成 1/2 课：下一单元仍锁定', () => {
    const ctx = ctxOf(['l0-1-1']);
    expect(isUnitUnlocked(unit('u0-2'), units, levels, ctx)).toBe(false);
    expect(getUnitStatus(unit('u0-1'), units, levels, ctx)).toBe('current');
  });

  it('前一单元全部课程完成：下一单元解锁并成为当前单元，再下一单元仍锁定', () => {
    const ctx = ctxOf(['l0-1-1', 'l0-1-2']);
    expect(isUnitUnlocked(unit('u0-2'), units, levels, ctx)).toBe(true);
    expect(getUnitStatus(unit('u0-1'), units, levels, ctx)).toBe('done');
    expect(getUnitStatus(unit('u0-2'), units, levels, ctx)).toBe('current');
    expect(isUnitUnlocked(unit('u0-3'), units, levels, ctx)).toBe(false);
    expect(findNextLesson(levels, units, lessons, ctx)?.lessonId).toBe('l0-2-1');
  });

  it('检查点通过仍可解锁下一单元（不依赖完成课程）', () => {
    const masteryStates = unit('u0-1').checkpointIds.map((id) => ({
      knowledgePointId: id,
      level: 'emerging' as const,
    }));
    const ctx = ctxOf([], { masteryStates });
    expect(isUnitUnlocked(unit('u0-2'), units, levels, ctx)).toBe(true);
  });

  it('家长手动开放（openedUnits）优先解锁', () => {
    const ctx = ctxOf([], { openedUnits: ['u0-2'] });
    expect(isUnitUnlocked(unit('u0-2'), units, levels, ctx)).toBe(true);
  });
});

describe('isLevelUnlocked（完成前一 Level 即解锁）', () => {
  it('L0 未完成时 L1 锁定；L0 全部课程完成即解锁 L1', () => {
    expect(isLevelUnlocked(level(1), levels, units, ctxOf([]))).toBe(false);
    expect(isLevelUnlocked(level(1), levels, units, ctxOf(l0LessonIds))).toBe(true);
  });

  it('L0 只差 1 课时 L1 仍锁定', () => {
    const almost = l0LessonIds.slice(0, -1);
    expect(isLevelUnlocked(level(1), levels, units, ctxOf(almost))).toBe(false);
  });

  it('L0 全部完成后推荐 L1 第一课', () => {
    const next = findNextLesson(levels, units, lessons, ctxOf(l0LessonIds));
    expect(next?.lessonId).toBe('l1-1-1');
  });
});

describe('未上线 Level（无 Unit/Lesson）', () => {
  const l3LessonIds = units.filter((u) => u.level === 3).flatMap((u) => u.lessonIds);

  it('无课程内容的 Level 状态为 coming（不再显示“继续”）', () => {
    const emptyLevel = { id: 'L9', level: 6, checkpointIds: [] };
    expect(getLevelStatus(emptyLevel, levels, units, ctxOf(l0LessonIds))).toBe('coming');
  });

  it('空检查点的上一级不视为通过：L5 不会被 L4 提前解锁', () => {
    const completed = [...l0LessonIds, ...l3LessonIds];
    expect(isLevelUnlocked(level(4), levels, units, ctxOf(completed))).toBe(true);
    expect(isLevelUnlocked(level(5), levels, units, ctxOf(completed))).toBe(false);
  });

  it('L4 在 L3 未完成且检查点未通过时保持锁定', () => {
    expect(isLevelUnlocked(level(4), levels, units, ctxOf(l0LessonIds))).toBe(false);
  });
});
