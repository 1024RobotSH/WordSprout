import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dataDir = join(process.cwd(), 'src/data/curriculum');
const read = <T>(name: string): T => JSON.parse(readFileSync(join(dataDir, name), 'utf8')) as T;

interface Curriculum {
  levels: { level: number; unitCount: number; lessonCount: number }[];
  units: { id: string; level: number; lessonIds: string[] }[];
  lessons: {
    lessonId: string;
    level: number;
    unitId: string;
    vocabulary: string[];
    learningObjectives: string[];
    completionCriteria?: { minActivitiesCompleted: number; allowRetry: boolean };
    activities: {
      type: string;
      knowledgePointIds: string[];
      options?: string[];
      answer?: string;
      config?: {
        storyAudio?: string;
        story?: { emoji?: string; text?: string }[];
        tiles?: { label?: string; order: number }[];
        pages?: { text: string }[];
      };
    }[];
  }[];
}
interface Vocab { words: { id: string; word: string; emoji: string; reviewed: boolean; category: string; image: string; audio: string }[] }
interface Kps { points: { id: string }[] }

const curriculum = read<Curriculum>('curriculum.json');
const vocab = read<Vocab>('vocabulary.json');
const kps = read<Kps>('knowledge-points.json');
const audio = read<{ scripts: { audioId: string; accent: string; status: string }[] }>('audio-scripts.json');
const images = read<{ images: { imageId: string; status: string }[] }>('image-manifest.json');

describe('全量内容一致性', () => {
  it('达到 PRD 规模：534+ 词、L3 12 单元、L4 12 课、L5 8+ 课（含词汇拓展课）', () => {
    expect(vocab.words.length).toBeGreaterThanOrEqual(534);
    expect(curriculum.units.filter((u) => u.level === 3).length).toBe(12);
    expect(curriculum.lessons.filter((l) => l.level === 4).length).toBeGreaterThanOrEqual(12);
    expect(curriculum.lessons.filter((l) => l.level === 5).length).toBeGreaterThanOrEqual(8);
  });

  it('全部 545 个单词的 emoji 全局唯一', () => {
    const byEmoji = new Map<string, string[]>();
    for (const word of vocab.words) {
      const ids = byEmoji.get(word.emoji) ?? [];
      ids.push(word.id);
      byEmoji.set(word.emoji, ids);
    }
    const dups = [...byEmoji.entries()].filter(([, ids]) => ids.length > 1);
    expect(dups, `重复 emoji：${dups.map(([e, ids]) => `${e}=${ids.join('/')}`).join('; ')}`).toEqual([]);
    expect(byEmoji.size).toBe(vocab.words.length);
  });

  it('课程词汇与学习目标无重复，且目标中的单词都属于本课词汇', () => {
    for (const lesson of curriculum.lessons) {
      expect(new Set(lesson.vocabulary).size, `${lesson.lessonId} 词汇重复`).toBe(lesson.vocabulary.length);
      expect(new Set(lesson.learningObjectives).size, `${lesson.lessonId} 学习目标重复`).toBe(lesson.learningObjectives.length);
      for (const kp of lesson.learningObjectives) {
        if (kp.startsWith('kp:word.')) {
          const wordId = kp.slice('kp:word.'.length);
          expect(lesson.vocabulary, `${lesson.lessonId} 目标词 ${wordId} 不在本课词汇中`).toContain(wordId);
        }
      }
    }
  });

  it('活动选项不重复且答案包含在选项中', () => {
    for (const lesson of curriculum.lessons) {
      for (const activity of lesson.activities) {
        if (!activity.options) continue;
        expect(new Set(activity.options).size, `${lesson.lessonId} 活动选项重复`).toBe(activity.options.length);
        if (activity.answer !== undefined) {
          expect(activity.options, `${lesson.lessonId} 答案不在选项中`).toContain(activity.answer);
        }
      }
    }
  });

  it('全部词库词汇都进入课程活动，且完成课程要求完成本课全部活动', () => {
    const activityWordIds = new Set<string>();
    for (const lesson of curriculum.lessons) {
      expect(
        lesson.completionCriteria?.minActivitiesCompleted,
        `${lesson.lessonId} 完成门槛应等于活动数`,
      ).toBe(lesson.activities.length);
      for (const activity of lesson.activities) {
        for (const kp of activity.knowledgePointIds) {
          if (kp.startsWith('kp:word.')) activityWordIds.add(kp.slice('kp:word.'.length));
        }
      }
    }
    const missing = vocab.words.filter((w) => !activityWordIds.has(w.id)).map((w) => w.id);
    expect(missing, `以下词汇未进入任何课程活动：${missing.slice(0, 10).join(', ')}`).toEqual([]);
  });

  it('Level 计数与实际单元/课程一致', () => {
    for (const lv of curriculum.levels) {
      expect(lv.unitCount).toBe(curriculum.units.filter((u) => u.level === lv.level).length);
      expect(lv.lessonCount).toBe(curriculum.lessons.filter((l) => l.level === lv.level).length);
    }
  });

  it('课程词汇、活动知识点引用闭合且词库唯一', () => {
    const wordIds = new Set(vocab.words.map((w) => w.id));
    const kpIds = new Set(kps.points.map((k) => k.id));
    expect(wordIds.size).toBe(vocab.words.length);
    for (const l of curriculum.lessons) {
      for (const v of l.vocabulary) expect(wordIds.has(v), `${l.lessonId} 引用未知词 ${v}`).toBe(true);
      for (const a of l.activities) {
        for (const k of a.knowledgePointIds) expect(kpIds.has(k), `${l.lessonId} 引用未知知识点 ${k}`).toBe(true);
      }
    }
  });

  it('所有 G14 故事排序活动都有故事上下文，且排序答案与故事顺序一致', () => {
    const sequences = curriculum.lessons.flatMap((l) =>
      l.activities.filter((a) => a.type === 'story_sequence').map((a) => ({ lessonId: l.lessonId, config: a.config ?? {} })),
    );
    expect(sequences.length).toBeGreaterThan(0);
    const approvedAudio = new Set(audio.scripts.filter((a) => a.status === 'approved').map((a) => `${a.audioId}|${a.accent}`));
    for (const { lessonId, config } of sequences) {
      const story = config.story ?? [];
      const tiles = [...(config.tiles ?? [])].sort((a, b) => a.order - b.order);
      expect(config.storyAudio, `${lessonId} 缺少故事音频 ID`).toBeTruthy();
      expect(approvedAudio.has(`${config.storyAudio}|en-US`), `${lessonId} 缺 en-US 故事音频`).toBe(true);
      expect(approvedAudio.has(`${config.storyAudio}|en-GB`), `${lessonId} 缺 en-GB 故事音频`).toBe(true);
      expect(story.length, `${lessonId} 缺少故事上下文`).toBe(tiles.length);
      expect(tiles.map((t) => t.order), `${lessonId} 排序编号不连续`).toEqual(tiles.map((_, i) => i + 1));
      tiles.forEach((tile, i) => {
        expect(story[i]?.text?.trim().length ?? 0, `${lessonId} 第 ${i + 1} 句故事为空`).toBeGreaterThan(0);
        expect(
          (story[i]?.text ?? '').toLowerCase().includes((tile.label ?? '').toLowerCase()),
          `${lessonId} 第 ${i + 1} 句故事未对应词块 ${tile.label}`,
        ).toBe(true);
      });
    }
  });

  it('所有 G15 绘本故事页都有已审核双口音音频，且音频文本与页面文本一致', () => {
    const approvedText = new Map(
      audio.scripts
        .filter((a) => a.status === 'approved')
        .map((a) => [`${a.audioId}|${a.accent}`, (a as { text?: string }).text ?? '']),
    );
    const stories = curriculum.lessons.flatMap((l) =>
      l.activities.filter((a) => a.type === 'story_explorer').map((a) => ({ lessonId: l.lessonId, config: a.config ?? {} })),
    );
    expect(stories.length).toBeGreaterThan(0);
    for (const { lessonId, config } of stories) {
      const pages = (config.pages ?? []) as { text: string }[];
      pages.forEach((page, i) => {
        const audioId = `story_g15_${lessonId}_p${i + 1}`;
        expect(approvedText.has(`${audioId}|en-US`), `${lessonId} 第 ${i + 1} 页缺 en-US 音频`).toBe(true);
        expect(approvedText.has(`${audioId}|en-GB`), `${lessonId} 第 ${i + 1} 页缺 en-GB 音频`).toBe(true);
        expect(approvedText.get(`${audioId}|en-US`), `${lessonId} 第 ${i + 1} 页音频文本不一致`).toBe(page.text);
      });
    }
  });

  it('所有已审核词汇具备双口音音频与已审核词图', () => {
    const approvedAudio = new Set(audio.scripts.filter((a) => a.status === 'approved').map((a) => `${a.audioId}|${a.accent}`));
    const approvedImages = new Set(images.images.filter((i) => i.status === 'approved').map((i) => i.imageId));
    for (const w of vocab.words.filter((x) => x.reviewed)) {
      expect(w.category, `${w.id} 缺少分类`).toBeTruthy();
      expect(approvedImages.has(w.image), `${w.id} 词图未审核`).toBe(true);
      expect(approvedAudio.has(`${w.audio}|en-US`), `${w.id} 缺 en-US 音频`).toBe(true);
      expect(approvedAudio.has(`${w.audio}|en-GB`), `${w.id} 缺 en-GB 音频`).toBe(true);
    }
  });
});
