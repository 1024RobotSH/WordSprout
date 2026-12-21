/**
 * 内容校验核心逻辑（PRD 12.8）—— 纯函数单元测试
 * 与 validate:content CLI 共用 scripts/contentValidation.mjs。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  checkAudioPairing,
  checkPrerequisiteIntegrity,
  findDuplicateWords,
  GCODE_TYPE_MAP,
  isPluralVariant,
  normalizeWordKey,
  validateAudioScripts,
  validateCopy,
} from '../scripts/contentValidation.mjs';

describe('normalizeWordKey / isPluralVariant（PRD 12.2 唯一性）', () => {
  it('小写化、去首尾空格、合并空白', () => {
    expect(normalizeWordKey('  Thank   You ')).toBe('thank you');
    expect(normalizeWordKey('CAT')).toBe('cat');
  });

  it('dog 与 dogs 为复数变体；bus 与 buses 也是', () => {
    expect(isPluralVariant('dog', 'dogs')).toBe(true);
    expect(isPluralVariant('bus', 'buses')).toBe(true);
    expect(isPluralVariant('cat', 'dog')).toBe(false);
    expect(isPluralVariant('book', 'books')).toBe(true);
  });

  it('重复词与复数变体均报错', () => {
    const errors = findDuplicateWords([
      { id: 'word_cat', word: 'cat' },
      { id: 'word_dog', word: 'dog' },
      { id: 'word_dog2', word: 'Dog' },
      { id: 'word_dogs', word: 'dogs' },
    ]);
    expect(errors).toHaveLength(2); // Dog 重复 + dogs 复数变体
  });
});

describe('checkPrerequisiteIntegrity（PRD 4.2 规则 1）', () => {
  it('先修引用存在且无环时通过', () => {
    const points = [
      { id: 'kp:a', prerequisites: [] },
      { id: 'kp:b', prerequisites: ['kp:a'] },
    ];
    expect(checkPrerequisiteIntegrity(points)).toEqual([]);
  });

  it('引用不存在的先修报错', () => {
    const points = [{ id: 'kp:a', prerequisites: ['kp:ghost'] }];
    const errors = checkPrerequisiteIntegrity(points);
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toContain('kp:ghost');
  });

  it('先修成环报错', () => {
    const points = [
      { id: 'kp:a', prerequisites: ['kp:b'] },
      { id: 'kp:b', prerequisites: ['kp:a'] },
    ];
    const errors = checkPrerequisiteIntegrity(points);
    expect(errors.some((e) => e.message.includes('环'))).toBe(true);
  });
});

describe('checkAudioPairing（PRD 12.7 双口音成对）', () => {
  it('双口音 approved 且版本一致时通过', () => {
    const scripts = [
      { audioId: 'word_cat', accent: 'en-US', status: 'approved', version: 1 },
      { audioId: 'word_cat', accent: 'en-GB', status: 'approved', version: 1 },
    ];
    expect(checkAudioPairing('word_cat', scripts, 'x')).toEqual([]);
  });

  it('缺一口音报错', () => {
    const scripts = [{ audioId: 'word_cat', accent: 'en-US', status: 'approved', version: 1 }];
    const errors = checkAudioPairing('word_cat', scripts, 'x');
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toContain('en-GB');
  });

  it('单口音 approved 报错', () => {
    const scripts = [
      { audioId: 'word_cat', accent: 'en-US', status: 'approved', version: 1 },
      { audioId: 'word_cat', accent: 'en-GB', status: 'draft', version: 1 },
    ];
    expect(checkAudioPairing('word_cat', scripts, 'x')).toHaveLength(1);
  });

  it('版本不一致报错', () => {
    const scripts = [
      { audioId: 'word_cat', accent: 'en-US', status: 'approved', version: 2 },
      { audioId: 'word_cat', accent: 'en-GB', status: 'approved', version: 1 },
    ];
    expect(checkAudioPairing('word_cat', scripts, 'x')).toHaveLength(1);
  });
});

describe('checkAudioPairing / validateAudioScripts（首发口音模式，PRD V2.3.1 第 17 条）', () => {
  it('首发仅 en-US：en-US approved + en-GB draft → 通过', () => {
    const scripts = [
      { audioId: 'word_cat', accent: 'en-US', status: 'approved', version: 1 },
      { audioId: 'word_cat', accent: 'en-GB', status: 'draft', version: 1 },
    ];
    expect(checkAudioPairing('word_cat', scripts, 'x', ['en-US'])).toEqual([]);
    expect(validateAudioScripts(scripts, ['en-US'])).toEqual([]);
  });

  it('首发仅 en-US：en-GB approved 而 en-US 未 approved → 报错', () => {
    const scripts = [
      { audioId: 'word_cat', accent: 'en-US', status: 'draft', version: 1 },
      { audioId: 'word_cat', accent: 'en-GB', status: 'approved', version: 1 },
    ];
    expect(checkAudioPairing('word_cat', scripts, 'x', ['en-US'])).toHaveLength(1);
    expect(validateAudioScripts(scripts, ['en-US'])).toHaveLength(1);
  });

  it('首发仅 en-US：en-GB 的版本不参与首发校验 → 通过', () => {
    const scripts = [
      { audioId: 'word_cat', accent: 'en-US', status: 'approved', version: 2 },
      { audioId: 'word_cat', accent: 'en-GB', status: 'approved', version: 1 },
    ];
    expect(checkAudioPairing('word_cat', scripts, 'x', ['en-US'])).toEqual([]);
  });

  it('默认双口音口径保持原行为（en-GB 未 approved 仍报错）', () => {
    const scripts = [
      { audioId: 'word_cat', accent: 'en-US', status: 'approved', version: 1 },
      { audioId: 'word_cat', accent: 'en-GB', status: 'draft', version: 1 },
    ];
    expect(checkAudioPairing('word_cat', scripts, 'x')).toHaveLength(1);
  });
});

describe('GCODE_TYPE_MAP（PRD 5.2.1）', () => {
  it('G01–G23 映射齐全且 type 唯一', () => {
    const gcodes = Object.keys(GCODE_TYPE_MAP);
    expect(gcodes).toHaveLength(23);
    expect(new Set(Object.values(GCODE_TYPE_MAP)).size).toBe(23);
    expect(GCODE_TYPE_MAP.G01).toBe('listen_choose_image');
    expect(GCODE_TYPE_MAP.G07).toBe('word_builder');
    expect(GCODE_TYPE_MAP.G23).toBe('letter_trace');
  });
});

describe('课程活动覆盖（Phase 6.6 新增题型已接入课程）', () => {
  const curriculum = JSON.parse(
    readFileSync(new URL('../src/data/curriculum/curriculum.json', import.meta.url), 'utf8'),
  ) as { lessons: { activities: { gCode: string; type: string }[] }[] };
  const used = new Map<string, string>();
  for (const lesson of curriculum.lessons) {
    for (const act of lesson.activities) used.set(act.gCode, act.type);
  }

  it.each([
    ['G13', 'spot_difference'],
    ['G14', 'story_sequence'],
    ['G15', 'story_explorer'],
    ['G18', 'word_hunt_plus'],
    ['G21', 'word_chain'],
    ['G22', 'role_play'],
  ])('%s 至少被一节课程引用且 type 映射正确', (gCode, type) => {
    expect(used.get(gCode)).toBe(type);
  });
});

describe('validateCopy（PRD 12.7）', () => {
  it('未审核文案被拒绝', () => {
    const errors = validateCopy({ 'copy.a.b': { en: 'a', zh: '甲', reviewed: false } });
    expect(errors).toHaveLength(1);
  });

  it('键名不以 copy. 开头被拒绝', () => {
    const errors = validateCopy({ 'bad.key': { en: 'a', zh: '甲', reviewed: true } });
    expect(errors.some((e) => e.message.includes('copy.'))).toBe(true);
  });

  it('合法文案通过', () => {
    const errors = validateCopy({ 'copy.a.b': { en: 'a', zh: '甲', reviewed: true } });
    expect(errors).toEqual([]);
  });
});
