/**
 * lint:decodable 拼读合规校验（PRD 12.8 / 验收 A15）—— 纯函数单元测试
 */
import { describe, expect, it } from 'vitest';
import { lintDecodable, taughtPhonicsKps } from '../scripts/decodableValidation.mjs';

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

type ActMeta = { activityId: string; gCode: string; type: string; config?: Record<string, unknown> };

const lesson = (activities: ActMeta[], prereqs: string[] = [], objectives: string[] = []) => ({
  lessonId: 'l1',
  prerequisites: prereqs,
  learningObjectives: objectives,
  activities,
});

describe('taughtPhonicsKps', () => {
  it('先修 ∪ 本课目标中的拼读知识点（忽略词汇/口语类）', () => {
    const kps = taughtPhonicsKps({
      prerequisites: ['kp:phonics.short_a', 'kp:word.word_cat'],
      learningObjectives: ['kp:phonics.cvc', 'kp:speak.greeting'],
    });
    expect([...kps].sort()).toEqual(['kp:phonics.cvc', 'kp:phonics.short_a']);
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
