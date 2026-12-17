/**
 * 课程解锁与状态判定（PRD 8.2.1 —— 纯函数，可单元测试）
 *
 * 解锁规则：
 * 1. Level 内：Unit 的第一个 lesson 默认解锁；后续 lesson 需前一 lesson 完成。
 * 2. Unit 解锁：前一 Unit 的掌握检查点通过后解锁；Level 0 的 Unit 0.1 默认解锁。
 * 3. Level 解锁：上一 Level 的掌握检查点通过后解锁。
 * 4. 家长手动开放（AppSettings.openedUnits / openedLevels）优先于检查点判定。
 */
import { checkCheckpoint, type CheckpointMastery } from './checkpoint';

export type LessonStatus = 'done' | 'current' | 'locked' | 'upcoming';
export type UnitStatus = 'done' | 'current' | 'locked' | 'upcoming';
export type LevelStatus = 'done' | 'current' | 'locked';

export interface UnlockContext {
  /** 当前档案已完成（completionCriteria 达成）的 lessonId 集合 */
  completedLessonIds: ReadonlySet<string>;
  /** 当前档案的知识点最佳掌握状态 */
  masteryStates: readonly CheckpointMastery[];
  /** 家长手动开放的 unit / level（本地设置，PRD 8.2.1 规则 4） */
  openedUnits: readonly string[];
  openedLevels?: readonly string[];
}

/**
 * 解锁判定使用的最小结构（TS 结构化类型）：
 * LevelSummary / Unit / Lesson 等实体直接满足这些形状，无需转换。
 */
export interface LevelMeta {
  id: string;
  level: number;
  checkpointIds: readonly string[];
}

export interface UnitMeta {
  id: string;
  level: number;
  order: number;
  lessonIds: readonly string[];
  checkpointIds: readonly string[];
}

export interface LessonMeta {
  lessonId: string;
  unitId: string;
  level: number;
  order: number;
}

/** 该 Unit 的检查点是否通过（或已被家长手动开放） */
export function isUnitCheckpointPassed(unit: UnitMeta, ctx: UnlockContext): boolean {
  if (ctx.openedUnits.includes(unit.id)) return true;
  return checkCheckpoint(ctx.masteryStates, unit.checkpointIds).passed;
}

/** 该 Level 的检查点是否通过（或已被家长手动开放） */
export function isLevelCheckpointPassed(level: LevelMeta, ctx: UnlockContext): boolean {
  if (ctx.openedLevels?.includes(level.id)) return true;
  return checkCheckpoint(ctx.masteryStates, level.checkpointIds).passed;
}

/** Level 解锁：L0 默认解锁；其余需上一 Level 检查点通过（PRD 8.2.1 规则 3） */
export function isLevelUnlocked(level: LevelMeta, levels: readonly LevelMeta[], ctx: UnlockContext): boolean {
  if (level.level === 0) return true;
  const prev = levels.find((l) => l.level === level.level - 1);
  if (!prev) return true;
  return isLevelCheckpointPassed(prev, ctx);
}

/** Unit 解锁：Level 内第 1 个 Unit 默认解锁；其余需前一 Unit 检查点通过（规则 2） */
export function isUnitUnlocked(unit: UnitMeta, units: readonly UnitMeta[], levels: readonly LevelMeta[], ctx: UnlockContext): boolean {
  const levelUnits = units.filter((u) => u.level === unit.level).sort((a, b) => a.order - b.order);
  if (levelUnits[0]?.id === unit.id) {
    const level = levels.find((l) => l.level === unit.level);
    return level ? isLevelUnlocked(level, levels, ctx) : true;
  }
  const idx = levelUnits.findIndex((u) => u.id === unit.id);
  const prev = levelUnits[idx - 1];
  if (!prev) return true;
  return isUnitCheckpointPassed(prev, ctx);
}

/** Lesson 解锁：Unit 内第 1 课默认解锁；后续课需前一课完成（规则 1） */
export function isLessonUnlocked(
  lesson: LessonMeta,
  unit: UnitMeta,
  units: readonly UnitMeta[],
  levels: readonly LevelMeta[],
  ctx: UnlockContext,
): boolean {
  if (!isUnitUnlocked(unit, units, levels, ctx)) return false;
  const idx = unit.lessonIds.indexOf(lesson.lessonId);
  if (idx <= 0) return true;
  const prevLessonId = unit.lessonIds[idx - 1];
  return ctx.completedLessonIds.has(prevLessonId);
}

export function getLessonStatus(
  lesson: LessonMeta,
  unit: UnitMeta,
  units: readonly UnitMeta[],
  levels: readonly LevelMeta[],
  ctx: UnlockContext,
): LessonStatus {
  if (ctx.completedLessonIds.has(lesson.lessonId)) return 'done';
  if (!isLessonUnlocked(lesson, unit, units, levels, ctx)) {
    // 已解锁单元内的未解锁课 = upcoming；未解锁单元的课 = locked
    return isUnitUnlocked(unit, units, levels, ctx) ? 'upcoming' : 'locked';
  }
  return 'current';
}

export function getUnitStatus(
  unit: UnitMeta,
  units: readonly UnitMeta[],
  levels: readonly LevelMeta[],
  ctx: UnlockContext,
): UnitStatus {
  const completed = unit.lessonIds.filter((id) => ctx.completedLessonIds.has(id));
  if (unit.lessonIds.length > 0 && completed.length === unit.lessonIds.length) return 'done';
  if (!isUnitUnlocked(unit, units, levels, ctx)) return 'locked';
  if (completed.length > 0) return 'current';
  // 已解锁、尚未开始，且是当前推进位置（本 Level 第一个未完成单元）
  const levelUnits = units
    .filter((u) => u.level === unit.level)
    .sort((a, b) => a.order - b.order);
  const firstOpen = levelUnits.find((u) => !(u.lessonIds.length > 0 && u.lessonIds.every((id) => ctx.completedLessonIds.has(id))));
  return firstOpen?.id === unit.id ? 'current' : 'upcoming';
}

export function getLevelStatus(
  level: LevelMeta,
  levels: readonly LevelMeta[],
  units: readonly UnitMeta[],
  ctx: UnlockContext,
): LevelStatus {
  const levelUnits = units.filter((u) => u.level === level.level);
  const allDone = levelUnits.length > 0 && levelUnits.every((u) => u.lessonIds.every((id) => ctx.completedLessonIds.has(id)));
  if (allDone) return 'done';
  return isLevelUnlocked(level, levels, ctx) ? 'current' : 'locked';
}

/** 当前学习路径上第一个“已解锁且未完成”的 lesson（PRD 7.6 规则 2） */
export function findNextLesson(
  levels: readonly LevelMeta[],
  units: readonly UnitMeta[],
  lessons: readonly LessonMeta[],
  ctx: UnlockContext,
): LessonMeta | null {
  for (const level of [...levels].sort((a, b) => a.level - b.level)) {
    if (!isLevelUnlocked(level, levels, ctx)) continue;
    for (const unit of units
      .filter((u) => u.level === level.level)
      .sort((a, b) => a.order - b.order)) {
      if (!isUnitUnlocked(unit, units, levels, ctx)) continue;
      for (const lessonId of unit.lessonIds) {
        const lesson = lessons.find((l) => l.lessonId === lessonId);
        if (!lesson) continue;
        if (ctx.completedLessonIds.has(lesson.lessonId)) continue;
        return lesson;
      }
    }
  }
  return null;
}
