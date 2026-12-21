/**
 * 课程数据访问层（PRD 6.3 课程与程序分离）
 * 课程内容通过 JSON 管理；正式数据必须通过 Schema 校验（构建时由 validate:content 执行，
 * 运行时不加载非法数据——校验失败会直接构建失败）。
 */
import curriculumJson from '@/data/curriculum/curriculum.json';
import vocabularyJson from '@/data/curriculum/vocabulary.json';
import knowledgePointsJson from '@/data/curriculum/knowledge-points.json';
import type {
  Course,
  KnowledgePoint,
  Lesson,
  LevelSummary,
  Unit,
  VocabularyItem,
  ZhAssist,
} from '@/data/entities';

export const course: Course = curriculumJson as unknown as Course;
export const vocabulary: VocabularyItem[] = (vocabularyJson as unknown as { words: VocabularyItem[] }).words;
export const knowledgePoints: KnowledgePoint[] = (knowledgePointsJson as unknown as { points: KnowledgePoint[] }).points;

export function getLevel(level: number): LevelSummary | undefined {
  return course.levels.find((l) => l.level === level);
}

export function getUnitsOfLevel(level: number): Unit[] {
  return course.units.filter((u) => u.level === level).sort((a, b) => a.order - b.order);
}

export function getUnit(unitId: string): Unit | undefined {
  return course.units.find((u) => u.id === unitId);
}

export function getLesson(lessonId: string): Lesson | undefined {
  return course.lessons.find((l) => l.lessonId === lessonId);
}

export function getLessonsOfUnit(unitId: string): Lesson[] {
  return course.lessons.filter((l) => l.unitId === unitId).sort((a, b) => a.order - b.order);
}

export function getVocabularyById(id: string): VocabularyItem | undefined {
  return vocabulary.find((w) => w.id === id);
}

export function getVocabularyByWord(word: string): VocabularyItem | undefined {
  return vocabulary.find((w) => w.word.toLowerCase() === word.toLowerCase());
}

export function getVocabularyByImage(imageId: string): VocabularyItem | undefined {
  return vocabulary.find((w) => w.image === imageId);
}

export function getKnowledgePoint(id: string): KnowledgePoint | undefined {
  return knowledgePoints.find((k) => k.id === id);
}

export function getKnowledgePointTitle(id: string): string {
  return getKnowledgePoint(id)?.title ?? id;
}

/** 课程标题本地化：按语言设置只显示中文或英文一组，不并排显示双语 */
export function localizedTitle(item: { title: string; titleZh?: string }, zhAssist: ZhAssist = 'initial'): string {
  return zhAssist === 'off' ? item.title : (item.titleZh ?? item.title);
}

/** 知识点 → 词汇（用于课程详情展示目标词） */
export function getLessonWords(lesson: Lesson): VocabularyItem[] {
  return lesson.vocabulary
    .map((id) => getVocabularyById(id))
    .filter((w): w is VocabularyItem => w !== undefined);
}
