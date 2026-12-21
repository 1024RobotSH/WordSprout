import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dataDir = join(process.cwd(), 'src/data/curriculum');
const read = <T>(name: string): T => JSON.parse(readFileSync(join(dataDir, name), 'utf8')) as T;

interface Curriculum {
  levels: { level: number; unitCount: number; lessonCount: number }[];
  units: { id: string; level: number; lessonIds: string[] }[];
  lessons: { lessonId: string; level: number; unitId: string; vocabulary: string[]; activities: { type: string; knowledgePointIds: string[] }[] }[];
}
interface Vocab { words: { id: string; word: string; reviewed: boolean; category: string; image: string; audio: string }[] }
interface Kps { points: { id: string }[] }

const curriculum = read<Curriculum>('curriculum.json');
const vocab = read<Vocab>('vocabulary.json');
const kps = read<Kps>('knowledge-points.json');
const audio = read<{ scripts: { audioId: string; accent: string; status: string }[] }>('audio-scripts.json');
const images = read<{ images: { imageId: string; status: string }[] }>('image-manifest.json');

describe('全量内容一致性', () => {
  it('达到 PRD 规模：534+ 词、L3 12 单元、L4 12 课、L5 8 课', () => {
    expect(vocab.words.length).toBeGreaterThanOrEqual(534);
    expect(curriculum.units.filter((u) => u.level === 3).length).toBe(12);
    expect(curriculum.lessons.filter((l) => l.level === 4).length).toBe(12);
    expect(curriculum.lessons.filter((l) => l.level === 5).length).toBe(8);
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
