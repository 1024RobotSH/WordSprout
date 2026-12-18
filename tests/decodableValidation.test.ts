/**
 * lint:decodable 拼读合规校验（PRD 12.8 / 验收 A15）—— 纯函数单元测试
 */
import { describe, expect, it } from 'vitest';
import { decodableRatio, lintDecodable, taughtPhonicsKps } from '../scripts/decodableValidation.mjs';

const vocab = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  word: id.replace('word_', ''),
  vocabularyType: 'decodable',
  decodableAt: '',
  ...overrides,
});

const act = (overrides: Record<string, unknown>) => ({
  activityId: 'act1',
  lessonId: 'l1',
  gCode: 'G07',
  type: 'word_builder',
  knowledgePointIds: [],
  config: {},
  ...overrides,
});

type ActMeta = {
  activityId: string;
  gCode: string;
  type: string;
  config?: Record<string, unknown>;
  answer?: string;
};

const lesson = (activities: ActMeta[], prereqs: string[] = [], objectives: string[] = [], vocabulary: string[] = []) => ({
  lessonId: 'l1',
  prerequisites: prereqs,
  learningObjectives: objectives,
  vocabulary,
  activities,
});

const ALL_SOUNDS = ['s', 'a', 't', 'i', 'p', 'n'].map((l) => `kp:letter.${l}.sound`);
const KP_PREREQS: Record<string, string[]> = {
  'kp:phonics.cvc': ALL_SOUNDS,
  'kp:phonics.short_a': ['kp:letter.a.sound'],
  'kp:phonics.short_i': ['kp:letter.i.sound'],
  'kp:phonemic.blend': ['kp:phonics.cvc'],
  'kp:letter.a.sound': [],
  'kp:letter.i.sound': [],
  'kp:letter.n.sound': [],
  'kp:letter.s.sound': [],
};

describe('taughtPhonicsKps', () => {
  it('先修 ∪ 本课目标中的拼读知识点（忽略词汇/口语类）', () => {
    const kps = taughtPhonicsKps({
      prerequisites: ['kp:phonics.short_a', 'kp:word.word_cat'],
      learningObjectives: ['kp:phonics.cvc', 'kp:speak.greeting'],
    });
    expect([...kps].sort()).toEqual(['kp:phonics.cvc', 'kp:phonics.short_a']);
  });

  it('传入先修图时按传递闭包展开（short_i → i.sound）', () => {
    const kps = taughtPhonicsKps(
      { prerequisites: ['kp:phonics.short_i'], learningObjectives: ['kp:phonemic.blend'] },
      KP_PREREQS,
    );
    expect(kps.has('kp:letter.i.sound')).toBe(true);
    // blend → cvc → 全部字母音
    for (const s of ALL_SOUNDS) expect(kps.has(s)).toBe(true);
  });
});

describe('lintDecodable', () => {
  it('目标词符合已学规则 → 通过', () => {
    const errors = lintDecodable(
      { lessons: [lesson([act({ config: { targetWord: 'cat' } })], ['kp:letter.c.sound', 'kp:phonics.short_a'], ['kp:phonics.cvc'])] },
      { word_cat: vocab('word_cat', { word: 'cat', decodableAt: 'kp:phonics.cvc' }) },
    );
    expect(errors).toEqual([]);
  });

  it('目标词 decodableAt 不在已学规则 → 报错（题目不得引用未教规则）', () => {
    const errors = lintDecodable(
      { lessons: [lesson([act({ config: { targetWord: 'cat' } })], ['kp:phonics.short_a'])] },
      { word_cat: vocab('word_cat', { word: 'cat', decodableAt: 'kp:phonics.digraph.sh' }) },
    );
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toContain('kp:phonics.digraph.sh');
  });

  it('未学规则词（story_word/sight_word）不得作拼读题答案', () => {
    const errors = lintDecodable(
      { lessons: [lesson([act({ config: { targetWord: 'the' } })], ['kp:phonics.short_a'])] },
      { word_the: vocab('word_the', { word: 'the', vocabularyType: 'taught_sight_word', decodableAt: 'kp:phonics.tricky.the' }) },
    );
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toContain('taught_sight_word');
  });

  it('目标词不在词库 → 报错', () => {
    const errors = lintDecodable(
      { lessons: [lesson([act({ config: { targetWord: 'ghost' } })], [])] },
      {},
    );
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toContain('ghost');
  });

  it('未填 decodableAt → 报错（12.2 必填）', () => {
    const errors = lintDecodable(
      { lessons: [lesson([act({ config: { targetWord: 'cat' } })], ['kp:phonics.cvc'])] },
      { word_cat: vocab('word_cat', { word: 'cat', decodableAt: '' }) },
    );
    expect(errors).toHaveLength(1);
  });

  it('听力/识别类活动（G01/G02）不受解码约束', () => {
    const errors = lintDecodable(
      {
        lessons: [
          lesson([
            act({ gCode: 'G01', type: 'listen_choose_image', config: {} }),
            act({ gCode: 'G02', type: 'look_choose_word', config: {} }),
          ]),
        ],
      },
      {},
    );
    expect(errors).toEqual([]);
  });
});

describe('lintDecodable 完整版（A15：拼读课课内词汇受控）', () => {
  const phonicsLesson = (vocabulary: string[]) => lesson([], [], ['kp:phonics.cvc'], vocabulary);

  it('拼读课中 decodable 词 decodableAt 超出已学规则 → 报错', () => {
    const errors = lintDecodable(
      { lessons: [phonicsLesson(['word_cat'])] },
      { word_cat: vocab('word_cat', { word: 'cat', decodableAt: 'kp:phonics.digraph.sh' }) },
    );
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toContain('kp:phonics.digraph.sh');
  });

  it('拼读课中 decodable 词未填 decodableAt → 报错（12.2 必填）', () => {
    const errors = lintDecodable(
      { lessons: [phonicsLesson(['word_cat'])] },
      { word_cat: vocab('word_cat', { word: 'cat', decodableAt: '' }) },
    );
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toContain('decodableAt');
  });

  it('拼读课中 listening_only 锚点词 → 允许（按听读理解教学）', () => {
    const errors = lintDecodable(
      { lessons: [phonicsLesson(['word_sun'])] },
      { word_sun: vocab('word_sun', { word: 'sun', vocabularyType: 'listening_only' }) },
    );
    expect(errors).toEqual([]);
  });

  it('非拼读课（无拼读知识点）课内词汇不受解码约束', () => {
    const errors = lintDecodable(
      { lessons: [lesson([], [], ['kp:word.word_cat'], ['word_cat'])] },
      { word_cat: vocab('word_cat', { word: 'cat', vocabularyType: 'listening_only' }) },
    );
    expect(errors).toEqual([]);
  });

  it('拼读课词汇引用不存在 → 报错', () => {
    const errors = lintDecodable(
      { lessons: [phonicsLesson(['word_ghost'])] },
      {},
    );
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toContain('word_ghost');
  });
});

describe('decodableRatio（PRD 3.7.1 故事可解码比例，Phase 6）', () => {
  const WORD_ID_TO_VOCAB = {
    word_sat: vocab('word_sat', { word: 'sat', vocabularyType: 'decodable', decodableAt: 'kp:phonics.cvc' }),
    word_tin: vocab('word_tin', { word: 'tin', vocabularyType: 'decodable', decodableAt: 'kp:phonics.cvc' }),
    word_the: vocab('word_the', { word: 'the', vocabularyType: 'taught_sight_word', decodableAt: 'kp:phonics.tricky.the' }),
    word_puppy: vocab('word_puppy', { word: 'puppy', vocabularyType: 'story_word', decodableAt: '' }),
  };
  const TAUGHT = ['kp:phonics.cvc'];

  it('全可解码文本（含已学 tricky word）→ 比例 1', () => {
    const r = decodableRatio('sat the tin.', TAUGHT, WORD_ID_TO_VOCAB, ['word_the']);
    expect(r.total).toBe(3);
    expect(r.decodable).toBe(3);
    expect(r.ratio).toBe(1);
  });

  it('未学的 tricky word 计入不可解码', () => {
    const r = decodableRatio('sat the tin.', TAUGHT, WORD_ID_TO_VOCAB, []); // the 未学
    expect(r.ratio).toBeCloseTo(2 / 3);
    expect(r.nonDecodable).toContain('the');
  });

  it('story_word 计为不可解码（提供图+音支持）', () => {
    const r = decodableRatio('sat the puppy.', TAUGHT, WORD_ID_TO_VOCAB, ['word_the']);
    expect(r.ratio).toBeCloseTo(2 / 3);
    expect(r.nonDecodable).toContain('puppy');
  });

  it('词库外单词计为不可解码（保守口径）', () => {
    const r = decodableRatio('sat dinosaur tin.', TAUGHT, WORD_ID_TO_VOCAB, []);
    expect(r.ratio).toBeCloseTo(2 / 3);
    expect(r.nonDecodable).toContain('dinosaur');
  });

  it('重复词次按词次计数；空文本比例为 1（无词次）', () => {
    const r = decodableRatio('sat sat sat puppy.', TAUGHT, WORD_ID_TO_VOCAB, []);
    expect(r.total).toBe(4);
    expect(r.ratio).toBe(0.75);
    expect(decodableRatio('', TAUGHT, WORD_ID_TO_VOCAB, []).ratio).toBe(1);
  });
});

describe('lintDecodable 完整版（G03 答案字母音与 decodableAt 引用）', () => {
  const g03 = (answer: string) => act({ gCode: 'G03', type: 'sound_to_letter', config: {}, answer });

  it('G03 答案字母已学过其字母音 → 通过', () => {
    const errors = lintDecodable(
      { lessons: [lesson([g03('A')], [], ['kp:letter.a.sound'])] },
      {},
    );
    expect(errors).toEqual([]);
  });

  it('G03 答案字母未学过其字母音 → 报错', () => {
    const errors = lintDecodable(
      { lessons: [lesson([g03('A')], [], ['kp:letter.s.sound'])] },
      {},
    );
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toContain('kp:letter.a.sound');
  });

  it('G03 答案字母音通过先修传递闭包获得 → 通过', () => {
    const errors = lintDecodable(
      { lessons: [lesson([g03('A')], ['kp:phonics.short_a'], ['kp:phonics.cvc'])] },
      {},
      ['kp:phonics.cvc', 'kp:phonics.short_a', 'kp:letter.a.sound'],
      KP_PREREQS,
    );
    expect(errors).toEqual([]);
  });

  it('decodableAt 引用不存在的知识点 → 报错（词汇级引用闭合）', () => {
    const errors = lintDecodable(
      { lessons: [] },
      { word_cat: vocab('word_cat', { word: 'cat', decodableAt: 'kp:phonics.ghost' }) },
      ['kp:phonics.cvc'],
    );
    expect(errors).toHaveLength(1);
    expect(errors[0].file).toBe('vocabulary.json');
  });

  it('decodableAt 引用存在的知识点 → 通过', () => {
    const errors = lintDecodable(
      { lessons: [] },
      { word_cat: vocab('word_cat', { word: 'cat', decodableAt: 'kp:phonics.cvc' }) },
      ['kp:phonics.cvc'],
    );
    expect(errors).toEqual([]);
  });
});
