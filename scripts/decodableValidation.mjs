/**
 * lint:decodable —— 拼读合规校验（PRD 12.8 / 验收 A15，纯函数，供 CLI 与单测共用）
 *
 * 规则（完整版，Phase 4 + 6）：
 * 1. 拼读题（G03/G04/G07/G08/G20 等解码/拼写类）中出现的单词（G07/G20 targetWord），
 *    必须符合该课已学规则（prerequisites ∪ learningObjectives 中的拼读知识点）。
 * 2. 未学规则词（vocabularyType = story_word / taught_sight_word / listening_only 且
 *    decodableAt 未指向已学知识点）不得作为拼读题答案。
 * 3. 拼读课的课内词汇（lesson.vocabulary）整体受控（A15）：
 *    decodable 词必须 decodableAt ∈ 本课已学拼读知识点；listening_only / taught_sight_word /
 *    story_word 允许（按听读理解教学，不要求独立解码）。
 * 4. G03 听音找字母的答案字母（单字母）必须已学过其字母音（kp:letter.{x}.sound ∈ 已学）。
 *    G04 大小写配对为形状识别（视觉匹配），不受音素范围约束。
 * 5. 词汇级：所有 decodableAt 非空的词，其引用的知识点必须存在（kpIds 传入时校验）。
 * 6. 听力/识别类活动（G01/G02/G05/G09 等）不受解码约束（听辨不要求解码）。
 * 7. 故事文本可解码比例（3.7.1，Phase 6 起）：decodableRatio 计算全篇可解码词次占比，
 *    供 Level 5 故事数据审核使用（可解码含已学规则词与 taught_sight_word；story_word 计为不可解码）。
 */

/** 涉及解码/拼写的活动 gCode（5.2.1：默认证据映射为 phonics / phonological 的产出型活动） */
export const DECODING_GCODES = new Set(['G03', 'G04', 'G07', 'G08', 'G20']);

/** 非解码要求的词型：不允许出现在拼读题答案中 */
export const NON_DECODABLE_TYPES = new Set(['story_word', 'taught_sight_word', 'listening_only']);

export const DECODABLE_KP_PREFIXES = ['kp:phonics.', 'kp:letter.'];

/**
 * 该课已学拼读知识点 = 先修 ∪ 本课目标，按知识点先修图取传递闭包
 * （先修的先修也是已学内容，如 kp:phonics.short_i → kp:letter.i.sound；
 *   先修链穿透 kp:phonemic.* 等中间域，但结果只收录拼读/字母类知识点）。
 * 不传 kpPrereqs 时退化为直接集合（保持纯函数最小依赖）。
 * @param {object} lesson
 * @param {Record<string, string[]>} [kpPrereqs] 知识点 id → 先修 id 列表
 */
export function taughtPhonicsKps(lesson, kpPrereqs) {
  const direct = [...(lesson.prerequisites ?? []), ...(lesson.learningObjectives ?? [])];
  if (!kpPrereqs) {
    return new Set(direct.filter((kp) => DECODABLE_KP_PREFIXES.some((p) => kp.startsWith(p))));
  }
  const closure = new Set();
  const seen = new Set();
  const visit = (kp) => {
    if (seen.has(kp)) return;
    seen.add(kp);
    if (DECODABLE_KP_PREFIXES.some((p) => kp.startsWith(p))) closure.add(kp);
    for (const pre of kpPrereqs[kp] ?? []) visit(pre);
  };
  for (const kp of direct) visit(kp);
  return closure;
}

/** 单字母 → 字母音知识点（如 "S" → kp:letter.s.sound）；非单字母返回 null */
export function letterSoundKp(letter) {
  const l = String(letter).trim().toLowerCase().replace(/[^a-z]/g, '');
  return l.length === 1 ? `kp:letter.${l}.sound` : null;
}

/** decodableAt 是否落在已学拼读知识点范围内（支持前缀匹配子规则，如 digraph.sh） */
export function isDecodableWithin(decodableAt, taught) {
  return [...taught].some((kp) => decodableAt === kp || decodableAt.startsWith(`${kp}.`));
}

/**
 * @param {object} curriculum 课程数据（含 lessons）
 * @param {Record<string, object>} wordIdToVocab 词汇 id → 词汇条目
 * @param {Iterable<string>} [kpIds] 全部知识点 id（用于校验 decodableAt 引用存在）
 * @param {Record<string, string[]>} [kpPrereqs] 知识点 id → 先修 id 列表（传递闭包用）
 * @returns {Array<{file, path, message}>}
 */
export function lintDecodable(curriculum, wordIdToVocab, kpIds, kpPrereqs) {
  const errors = [];
  const knownKpIds = new Set(kpIds ?? []);

  for (const lesson of curriculum.lessons ?? []) {
    const taught = taughtPhonicsKps(lesson, kpPrereqs);
    const isPhonicsLesson = taught.size > 0;
    const lessonPath = `lessons[${lesson.lessonId}]`;

    // 规则 3：拼读课的课内词汇受控（A15）
    if (isPhonicsLesson) {
      for (const wordId of lesson.vocabulary ?? []) {
        const vocab = wordIdToVocab[wordId];
        if (!vocab) {
          errors.push({ file: 'curriculum.json', path: `${lessonPath}.vocabulary`, message: `词汇引用不存在: ${wordId}` });
          continue;
        }
        if (vocab.vocabularyType === 'decodable') {
          if (!vocab.decodableAt) {
            errors.push({ file: 'curriculum.json', path: `${lessonPath}.vocabulary`, message: `拼读课词汇 ${vocab.word}（decodable）未填写 decodableAt（12.2 必填）` });
          } else if (!isDecodableWithin(vocab.decodableAt, taught)) {
            errors.push({ file: 'curriculum.json', path: `${lessonPath}.vocabulary`, message: `拼读课词汇 ${vocab.word} 的 decodableAt=${vocab.decodableAt} 不在本课已学拼读知识点 ${[...taught].join(', ') || '（无）'} 中（词汇不得引用尚未教学的规则）` });
          }
        }
      }
    }

    for (const act of lesson.activities ?? []) {
      if (!DECODING_GCODES.has(act.gCode)) continue;
      const path = `lessons[${lesson.lessonId}].activities[${act.activityId}]`;

      // 规则 1/2：G07 / G20 的 targetWord
      const targetWord = act.config?.targetWord;
      if (typeof targetWord === 'string' && targetWord) {
        const vocab = wordIdToVocab[targetWord] ?? Object.values(wordIdToVocab).find((v) => v.word === targetWord);
        if (!vocab) {
          errors.push({ file: 'curriculum.json', path, message: `拼读题目标词 ${targetWord} 不在词库中（词汇引用缺失）` });
          continue;
        }
        if (NON_DECODABLE_TYPES.has(vocab.vocabularyType)) {
          errors.push({ file: 'curriculum.json', path, message: `拼读题答案 ${targetWord} 为 ${vocab.vocabularyType}（未学规则词），不得作为拼读题答案（PRD 12.8）` });
          continue;
        }
        if (!vocab.decodableAt) {
          errors.push({ file: 'curriculum.json', path, message: `拼读题目标词 ${targetWord} 未填写 decodableAt（12.2 必填）` });
          continue;
        }
        if (!isDecodableWithin(vocab.decodableAt, taught)) {
          errors.push({ file: 'curriculum.json', path, message: `拼读题目标词 ${targetWord} 的 decodableAt=${vocab.decodableAt} 不在本课已学拼读知识点 ${[...taught].join(', ') || '（无）'} 中（题目不得引用尚未教学的规则）` });
        }
      }

      // 规则 4：G03 答案字母的字母音必须已学
      if (act.gCode === 'G03' && typeof act.answer === 'string' && act.answer) {
        const kp = letterSoundKp(act.answer);
        if (kp && !taught.has(kp)) {
          errors.push({ file: 'curriculum.json', path, message: `G03 答案字母 ${act.answer} 的字母音 ${kp} 不在本课已学拼读知识点中（题目不得引用尚未教学的字母音）` });
        }
      }
    }
  }

  // 规则 5：词汇级 decodableAt 引用必须存在（12.2 / 4.2 引用闭合）
  if (knownKpIds.size > 0) {
    for (const [wordId, vocab] of Object.entries(wordIdToVocab)) {
      if (!vocab.decodableAt) continue;
      if (!knownKpIds.has(vocab.decodableAt)) {
        errors.push({ file: 'vocabulary.json', path: `words[${wordId}]`, message: `decodableAt 引用的知识点不存在: ${vocab.decodableAt}` });
      }
    }
  }

  return errors;
}

/* ---------- 故事可解码比例（PRD 3.7.1：可解码含已学规则词与已学 tricky words，占比 ≥80%） ---------- */

/** 规范化词形：小写、去标点（保留内部撇号，如 "I'm"） */
export function normalizeStoryToken(token) {
  return String(token).trim().toLowerCase().replace(/^[^a-z']+|[^a-z']+$/g, '');
}

/** 单词是否可解码：decodableAt ∈ 已学规则，或为已学 taught_sight_word（tricky word） */
export function isTokenDecodable(token, taughtKps, wordIdToVocab, taughtSightWordIds) {
  const vocab = Object.values(wordIdToVocab).find((v) => v.word === token);
  if (!vocab) return false; // 词库外词：不可解码（计入分母，保守口径）
  if (vocab.vocabularyType === 'taught_sight_word') {
    return taughtSightWordIds.has(vocab.id) || (vocab.decodableAt && isDecodableWithin(vocab.decodableAt, taughtKps));
  }
  return Boolean(vocab.decodableAt) && isDecodableWithin(vocab.decodableAt, taughtKps);
}

/**
 * 故事文本可解码比例（3.7.1：可解码词次 / 全篇词次；目标 ≥ 80%）
 * @param {string} text 故事全文
 * @param {Set<string>|string[]} taughtKps 该故事所在阶段的已学拼读知识点
 * @param {Record<string, object>} wordIdToVocab 词汇 id → 词汇条目
 * @param {Set<string>|string[]} taughtSightWordIds 已学 tricky word 的词汇 id（如 word_the）
 * @returns {{ total: number, decodable: number, ratio: number, nonDecodable: string[] }}
 */
export function decodableRatio(text, taughtKps, wordIdToVocab, taughtSightWordIds = []) {
  const taught = taughtKps instanceof Set ? taughtKps : new Set(taughtKps);
  const sight = taughtSightWordIds instanceof Set ? taughtSightWordIds : new Set(taughtSightWordIds);
  const tokens = String(text)
    .toLowerCase()
    .split(/[^a-z']+/)
    .map(normalizeStoryToken)
    .filter(Boolean);
  const nonDecodable = [];
  let decodable = 0;
  for (const token of tokens) {
    if (isTokenDecodable(token, taught, wordIdToVocab, sight)) {
      decodable++;
    } else if (!nonDecodable.includes(token)) {
      nonDecodable.push(token);
    }
  }
  const total = tokens.length;
  return { total, decodable, ratio: total === 0 ? 1 : decodable / total, nonDecodable };
}
