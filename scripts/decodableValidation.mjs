/**
 * lint:decodable —— 拼读合规校验（PRD 12.8，纯函数，供 CLI 与单测共用）
 * 规则：
 * 1. 每节课的拼读题（G03/G04/G07/G08/G20 等解码/拼写类）中出现的单词，
 *    必须符合该课已学规则（prerequisites ∪ learningObjectives 中的拼读知识点）。
 * 2. 未学规则词（vocabularyType = story_word / taught_sight_word / listening_only 且
 *    decodableAt 未指向已学知识点）不得作为拼读题答案。
 * 3. 听力/识别类活动（G01/G02/G05/G09 等）不受此限（听辨不要求解码）。
 */

/** 涉及解码/拼写的活动 gCode（5.2.1：默认证据映射为 phonics / phonological 的产出型活动） */
export const DECODING_GCODES = new Set(['G03', 'G04', 'G07', 'G08', 'G20']);

/** 非解码要求的词型：不允许出现在拼读题答案中 */
export const NON_DECODABLE_TYPES = new Set(['story_word', 'taught_sight_word', 'listening_only']);

export const DECODABLE_KP_PREFIXES = ['kp:phonics.', 'kp:letter.'];

/** 该课已学拼读知识点 = 先修 ∪ 本课目标中的拼读类知识点 */
export function taughtPhonicsKps(lesson) {
  const all = [...(lesson.prerequisites ?? []), ...(lesson.learningObjectives ?? [])];
  return new Set(all.filter((kp) => DECODABLE_KP_PREFIXES.some((p) => kp.startsWith(p))));
}

/**
 * @returns {Array<{file, path, message}>}
 */
export function lintDecodable(curriculum, wordIdToVocab) {
  const errors = [];
  const vocabIds = new Set(Object.keys(wordIdToVocab));

  for (const lesson of curriculum.lessons ?? []) {
    const taught = taughtPhonicsKps(lesson);
    for (const act of lesson.activities ?? []) {
      if (!DECODING_GCODES.has(act.gCode)) continue;
      const path = `lessons[${lesson.lessonId}].activities[${act.activityId}]`;

      // G07 / G20：targetWord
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
        const ok = [...taught].some((kp) => vocab.decodableAt === kp || vocab.decodableAt.startsWith(`${kp}.`));
        if (!ok) {
          errors.push({ file: 'curriculum.json', path, message: `拼读题目标词 ${targetWord} 的 decodableAt=${vocab.decodableAt} 不在本课已学拼读知识点 ${[...taught].join(', ') || '（无）'} 中（题目不得引用尚未教学的规则）` });
        }
      }
      void vocabIds;
    }
  }
  return errors;
}
