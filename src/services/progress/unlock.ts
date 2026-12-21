/**
 * 课程解锁与状态判定（PRD 8.2.1 —— 纯函数，可单元测试）
 *
 * 解锁规则：
 * 1. Level 内：Unit 的第一个 lesson 默认解锁；后续 lesson 需前一 lesson 完成。
 * 2. Unit 解锁：前一 Unit 全部课程完成，或前一 Unit 的掌握检查点通过；Level 0 的 Unit 0.1 默认解锁。
 * 3. Level 解锁：上一 Level 全部课程完成，或上一 Level 的掌握检查点通过。
 * 4. 家长手动开放（AppSettings.openedUnits / openedLevels）优先于检查点判定。
 *
 * 说明：掌握检查点（≥80% 核心知识点初步掌握）要求 ≥2 种题型 + 24h 间隔，
 * 仅靠完成课程当日无法达成；为保证学习路径不被永久卡住，完成前一 Unit/Level 全部课程即解锁。
 */
import { checkCheckpoint, type CheckpointMastery } from './checkpoint';

export type LessonStatus = 'done' | 'current' | 'locked' | 'upcoming';
export type UnitStatus = 'done' | 'current' | 'locked' | 'upcoming';
export type LevelStatus = 'done' | 'current' | 'locked' | 'coming';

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

/** 词汇拓展单元（独立于主线课程，不参与 Level 完成判定，避免影响已有进度与解锁） */
export function isExtensionUnit(unit: Pick<UnitMeta, 'id'>): boolean {
  return unit.id.startsWith('u-ext-');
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

/** Unit 是否全部课程已完成 */
export function isUnitCompleted(unit: UnitMeta, ctx: UnlockContext): boolean {
  return unit.lessonIds.length > 0 && unit.lessonIds.every((id) => ctx.completedLessonIds.has(id));
}

/** Level 是否有已上线的课程内容（无 Unit 或全部 Unit 无 Lesson 视为未上线） */
export function hasLevelContent(level: LevelMeta, units: readonly UnitMeta[]): boolean {
  return units.some((u) => u.level === level.level && u.lessonIds.length > 0);
}

/** Level 是否全部课程已完成（仅统计主线单元；无课程的 Level 不视为完成，避免误解锁） */
export function isLevelCompleted(level: LevelMeta, units: readonly UnitMeta[], ctx: UnlockContext): boolean {
  const lessonIds = units
    .filter((u) => u.level === level.level && !isExtensionUnit(u))
    .flatMap((u) => u.lessonIds);
  return lessonIds.length > 0 && lessonIds.every((id) => ctx.completedLessonIds.has(id));
}

/** Level 解锁：L0 默认解锁；其余需上一 Level 全部课程完成或检查点通过（PRD 8.2.1 规则 3） */
export function isLevelUnlocked(
  level: LevelMeta,
  levels: readonly LevelMeta[],
  units: readonly UnitMeta[],
  ctx: UnlockContext,
): boolean {
  if (level.level === 0) return true;
  if (ctx.openedLevels?.includes(level.id)) return true;
  const prev = levels.find((l) => l.level === level.level - 1);
  if (!prev) return true;
  // 上一 Level 尚无课程内容时，空检查点集合不得视为“通过”（避免未上线 Level 被提前解锁）
  if (!hasLevelContent(prev, units)) return false;
  return isLevelCheckpointPassed(prev, ctx) || isLevelCompleted(prev, units, ctx);
}

/** Unit 解锁：Level 内第 1 个 Unit 默认解锁；其余需前一 Unit 全部课程完成或检查点通过（规则 2） */
export function isUnitUnlocked(unit: UnitMeta, units: readonly UnitMeta[], levels: readonly LevelMeta[], ctx: UnlockContext): boolean {
  if (ctx.openedUnits.includes(unit.id)) return true;
  const levelUnits = units.filter((u) => u.level === unit.level).sort((a, b) => a.order - b.order);
  if (levelUnits[0]?.id === unit.id) {
    const level = levels.find((l) => l.level === unit.level);
    return level ? isLevelUnlocked(level, levels, units, ctx) : true;
  }
  const idx = levelUnits.findIndex((u) => u.id === unit.id);
  const prev = levelUnits[idx - 1];
  if (!prev) return true;
  return isUnitCheckpointPassed(prev, ctx) || isUnitCompleted(prev, ctx);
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
  if (!hasLevelContent(level, units)) return 'coming';
  if (isLevelCompleted(level, units, ctx)) {
    // 主线完成但词汇拓展未完成时仍显示“继续”，让新内容在地图上可见
    const allLessonIds = units.filter((u) => u.level === level.level).flatMap((u) => u.lessonIds);
    const allDone = allLessonIds.length > 0 && allLessonIds.every((id) => ctx.completedLessonIds.has(id));
    if (allDone) return 'done';
    return isLevelUnlocked(level, levels, units, ctx) ? 'current' : 'locked';
  }
  return isLevelUnlocked(level, levels, units, ctx) ? 'current' : 'locked';
}

/** 当前学习路径上第一个“已解锁且未完成”的 lesson（PRD 7.6 规则 2；优先主线课程，全部主线完成后才推荐词汇拓展） */
export function findNextLesson(
  levels: readonly LevelMeta[],
  units: readonly UnitMeta[],
  lessons: readonly LessonMeta[],
  ctx: UnlockContext,
): LessonMeta | null {
  const scan = (extension: boolean): LessonMeta | null => {
    for (const level of [...levels].sort((a, b) => a.level - b.level)) {
      if (!isLevelUnlocked(level, levels, units, ctx)) continue;
      for (const unit of units
        .filter((u) => u.level === level.level && isExtensionUnit(u) === extension)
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
  };
  return scan(false) ?? scan(true);
}
