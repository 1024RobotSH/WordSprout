/**
 * 内容校验核心逻辑（PRD 12.8 —— validate:content 门禁）
 * 供 CLI（validate-content.mjs）与单元测试共用；全部为纯函数。
 *
 * 校验范围：
 * - JSON Schema 校验（词汇 / 知识点 / 课程 / 文案 / 音频脚本 / 图片清单）
 * - 词汇唯一性：id 唯一；word 标准化键唯一（含复数变体归一化，PRD 12.2）
 * - 词汇准入：reviewed=true 必须 image/audio/category 齐全且 accents 同时含 en-US 与 en-GB
 * - 词库总数：complete=true 时必须等于 534（全量上线校验）
 * - 知识点：ID 唯一、prerequisites 存在且无环（PRD 4.2 规则 1）
 * - 课程：gCode/type 映射符合 5.2.1；知识点引用存在；lesson/unit 互引闭合；
 *   课内 vocabulary 引用存在；已审核（reviewed）课程的音频/图片引用闭合且清单状态 approved；
 *   口音成对：引用音频须全部首发口音 approved 且版本一致（首发口径 LAUNCH_ACCENTS，PRD 12.7）
 * - 文案：copy.* 键名规范、en/zh 齐全、reviewed=true（PRD 12.7）
 */
import Ajv from 'ajv';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const TOTAL_WORD_COUNT = 534; // PRD 3.2.1：全量词库唯一词数

/**
 * 首发口音模式（决策 2026-12-18，PRD V2.3.1 第 17 条）：首发仅 en-US，en-GB 推迟。
 * 音频脚本保留双口音记录行（en-GB 可保持 draft），但已审核课程/词库的准入只要求首发口音 approved。
 * 恢复双口音批次时改为 ['en-US', 'en-GB'] 并同步单测。
 */
export const LAUNCH_ACCENTS = Object.freeze(['en-US']);

/* ---------- 5.2.1 映射表（与 src/data/activityTypes.ts 保持一致，脚本不依赖 TS 编译） ---------- */
export const GCODE_TYPE_MAP = Object.freeze({
  G01: 'listen_choose_image', G02: 'look_choose_word', G03: 'sound_to_letter',
  G04: 'upper_lower_match', G05: 'rhyme_detective', G06: 'first_sound',
  G07: 'word_builder', G08: 'sound_boxes', G09: 'word_match', G10: 'look_speak',
  G11: 'listen_choose_scene', G12: 'word_hunt', G13: 'spot_difference',
  G14: 'story_sequence', G15: 'story_explorer', G16: 'match_clear', G17: 'sort_it',
  G18: 'word_hunt_plus', G19: 'shadow_match', G20: 'balloon_spell',
  G21: 'word_chain', G22: 'role_play', G23: 'letter_trace',
});

/* ---------- 词汇唯一性（PRD 12.2） ---------- */
export function normalizeWordKey(word) {
  return String(word).trim().toLowerCase().replace(/\s+/g, ' ');
}

/** 复数变体：dog/dogs、bus/buses 等视为同一词（-s 与 -es 后缀对，不做破坏性词干化） */
export function isPluralVariant(a, b) {
  return a === `${b}s` || b === `${a}s` || a === `${b}es` || b === `${a}es`;
}

export function findDuplicateWords(words) {
  const byId = new Map();
  const byKey = new Map();
  const errors = [];
  for (const w of words) {
    if (byId.has(w.id)) {
      errors.push({ file: 'vocabulary.json', path: `words[${w.id}]`, message: `id 重复: ${w.id}` });
    }
    byId.set(w.id, w);
    const key = normalizeWordKey(w.word);
    const prev = byKey.get(key);
    if (prev) {
      errors.push({ file: 'vocabulary.json', path: `words[${w.id}]`, message: `word "${w.word}" 与 "${prev.word}"（${prev.id}）标准化键重复` });
    }
    for (const other of byKey.values()) {
      if (other.id !== w.id && isPluralVariant(key, normalizeWordKey(other.word))) {
        errors.push({ file: 'vocabulary.json', path: `words[${w.id}]`, message: `word "${w.word}" 与 "${other.word}"（${other.id}）为复数变体，禁止重复` });
        break;
      }
    }
    byKey.set(key, w);
  }
  return errors;
}

/* ---------- Schema 校验封装 ---------- */
export function validateWithSchema(ajv, schemaPath, data, file) {
  const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
  const validate = ajv.compile(schema);
  if (validate(data)) return [];
  return (validate.errors ?? []).map((e) => ({
    file,
    path: e.instancePath || '(root)',
    message: `${e.message}${e.params?.additionalProperty ? `（多余字段: ${e.params.additionalProperty}）` : ''}`,
  }));
}

/* ---------- 知识点：先修引用与无环（PRD 4.2 规则 1） ---------- */
export function checkPrerequisiteIntegrity(points) {
  const errors = [];
  const ids = new Set(points.map((p) => p.id));
  const seen = new Set(points.map((p) => p.id));
  const byId = new Map(points.map((p) => [p.id, p]));

  // 引用存在
  for (const p of points) {
    for (const pre of p.prerequisites ?? []) {
      if (!ids.has(pre)) {
        errors.push({ file: 'knowledge-points.json', path: `points[${p.id}].prerequisites`, message: `先修知识点不存在: ${pre}` });
      }
    }
  }

  // 无环（DFS 三色标记）
  const VISITING = 1;
  const DONE = 2;
  const state = new Map();
  const stack = [];
  const visit = (id) => {
    if (state.get(id) === DONE) return;
    if (state.get(id) === VISITING) {
      const cycle = [...stack.slice(stack.indexOf(id)), id].join(' → ');
      errors.push({ file: 'knowledge-points.json', path: `points[${id}]`, message: `先修关系存在环: ${cycle}` });
      return;
    }
    state.set(id, VISITING);
    stack.push(id);
    for (const pre of byId.get(id)?.prerequisites ?? []) {
      if (ids.has(pre)) visit(pre);
    }
    stack.pop();
    state.set(id, DONE);
  };
  for (const id of ids) visit(id);
  void seen;
  return errors;
}

/* ---------- 课程：引用闭合 / gCode 映射 / 资产引用 ---------- */
export function validateCurriculum(curriculum, deps) {
  const errors = [];
  const { knowledgePointIds, vocabIds, audioScripts, imageManifest, wordIdToVocab } = deps;

  const unitIds = new Set(curriculum.units.map((u) => u.id));
  const lessonIds = new Set(curriculum.lessons.map((l) => l.lessonId));
  const levelNums = new Set(curriculum.levels.map((l) => l.level));

  // Level / Unit / Lesson 结构互引
  for (const unit of curriculum.units) {
    if (!levelNums.has(unit.level)) {
      errors.push({ file: 'curriculum.json', path: `units[${unit.id}]`, message: `level ${unit.level} 未在 levels 中定义` });
    }
    for (const lid of unit.lessonIds) {
      if (!lessonIds.has(lid)) {
        errors.push({ file: 'curriculum.json', path: `units[${unit.id}].lessonIds`, message: `引用的 lesson 不存在: ${lid}` });
      }
    }
  }
  for (const lesson of curriculum.lessons) {
    if (!unitIds.has(lesson.unitId)) {
      errors.push({ file: 'curriculum.json', path: `lessons[${lesson.lessonId}]`, message: `unitId 不存在: ${lesson.unitId}` });
    }
    const unit = curriculum.units.find((u) => u.id === lesson.unitId);
    if (unit && !unit.lessonIds.includes(lesson.lessonId)) {
      errors.push({ file: 'curriculum.json', path: `lessons[${lesson.lessonId}]`, message: `未登记在 unit ${unit.id} 的 lessonIds 中` });
    }
    for (const kp of [...lesson.learningObjectives, ...lesson.prerequisites]) {
      if (!knowledgePointIds.has(kp)) {
        errors.push({ file: 'curriculum.json', path: `lessons[${lesson.lessonId}]`, message: `知识点引用不存在: ${kp}` });
      }
    }
    for (const wordId of lesson.vocabulary) {
      if (!vocabIds.has(wordId)) {
        errors.push({ file: 'curriculum.json', path: `lessons[${lesson.lessonId}].vocabulary`, message: `词汇引用不存在: ${wordId}` });
      }
    }

    const reviewed = lesson.contentReview?.status === 'reviewed';
    for (const act of lesson.activities) {
      if (GCODE_TYPE_MAP[act.gCode] !== act.type) {
        errors.push({ file: 'curriculum.json', path: `lessons[${lesson.lessonId}].activities[${act.activityId}]`, message: `gCode ${act.gCode} 与 type ${act.type} 不符合 5.2.1 映射（应为 ${GCODE_TYPE_MAP[act.gCode]}）` });
      }
      if (act.lessonId !== lesson.lessonId) {
        errors.push({ file: 'curriculum.json', path: `lessons[${lesson.lessonId}].activities[${act.activityId}]`, message: 'activity.lessonId 与所属 lesson 不一致' });
      }
      for (const kp of act.knowledgePointIds ?? []) {
        if (!knowledgePointIds.has(kp)) {
          errors.push({ file: 'curriculum.json', path: `lessons[${lesson.lessonId}].activities[${act.activityId}]`, message: `知识点引用不存在: ${kp}` });
        }
      }
      // 已审核课程的资产引用闭合（PRD 12.8）
      if (reviewed) {
        for (const audioRef of [act.promptAudio].filter(Boolean)) {
          errors.push(...checkAudioPairing(audioRef, audioScripts, `lessons[${lesson.lessonId}].activities[${act.activityId}].promptAudio`, LAUNCH_ACCENTS));
        }
        for (const imgRef of [...(act.options ?? []), ...(act.promptImage ? [act.promptImage] : []), ...(act.answer ? [act.answer] : [])].filter((r) => r.startsWith('img_'))) {
          const img = imageManifest.find((m) => m.imageId === imgRef);
          if (!img) {
            errors.push({ file: 'curriculum.json', path: `lessons[${lesson.lessonId}].activities[${act.activityId}]`, message: `图片引用不存在于 image-manifest: ${imgRef}` });
          } else if (img.status !== 'approved') {
            errors.push({ file: 'curriculum.json', path: `lessons[${lesson.lessonId}].activities[${act.activityId}]`, message: `图片 ${imgRef} 状态为 ${img.status}，已审核课程只允许引用 approved 资产` });
          }
        }
      }
    }
  }

  // 已审核课程引用的词汇必须 reviewed=true 且双口音齐备
  for (const lesson of curriculum.lessons) {
    if (lesson.contentReview?.status !== 'reviewed') continue;
    for (const wordId of lesson.vocabulary) {
      const vocab = wordIdToVocab.get(wordId);
      if (!vocab) continue;
      if (!vocab.reviewed) {
        errors.push({ file: 'curriculum.json', path: `lessons[${lesson.lessonId}].vocabulary`, message: `词汇 ${wordId} 未审核（reviewed=false），不得进入已审核课程` });
      }
    }
  }
  return errors;
}

/**
 * 口音成对校验（PRD 12.7/12.8；首发口径见 LAUNCH_ACCENTS）：
 * 引用的 audioId 须解析出全部首发口音 approved 且版本一致；非首发口音行可保持 draft（记录保留）。
 * @param {string} audioRef
 * @param {Array} audioScripts
 * @param {string} path 课程数据中的引用位置
 * @param {string[]} [launchAccents] 首发口音列表（默认双口音，与旧单测行为一致）
 */
export function checkAudioPairing(audioRef, audioScripts, path, launchAccents = ['en-US', 'en-GB']) {
  const errors = [];
  const rows = audioScripts.filter((s) => s.audioId === audioRef);
  const versions = new Set();
  for (const accent of launchAccents) {
    const row = rows.find((r) => r.accent === accent);
    if (!row) {
      errors.push({ file: 'curriculum.json', path, message: `音频 ${audioRef} 缺少 ${accent} 脚本（口音须成对记录）` });
      continue;
    }
    if (row.status !== 'approved') {
      errors.push({ file: 'curriculum.json', path, message: `音频 ${audioRef} 首发口音 ${accent} 未 approved（当前: ${row.status}；首发口音须全部 approved）` });
      continue;
    }
    versions.add(row.version);
  }
  if (versions.size > 1) {
    errors.push({ file: 'curriculum.json', path, message: `音频 ${audioRef} 口音版本不一致 ${[...versions].map((v) => `v${v}`).join(' / ')}（PRD 12.7 版本号同步）` });
  }
  return errors;
}

/* ---------- 词汇语义校验（唯一性之外） ---------- */
export function validateVocabularySemantics(vocabData, launchAccents = ['en-US', 'en-GB']) {
  const errors = [];
  if (vocabData.complete === true && vocabData.words.length !== TOTAL_WORD_COUNT) {
    errors.push({ file: 'vocabulary.json', path: 'words', message: `complete=true 但词数 ${vocabData.words.length} ≠ ${TOTAL_WORD_COUNT}（PRD 12.2 总数约束）` });
  }
  for (const w of vocabData.words) {
    if (w.reviewed === true) {
      const missing = launchAccents.filter((a) => !(w.accents ?? []).includes(a));
      if (missing.length > 0) {
        errors.push({ file: 'vocabulary.json', path: `words[${w.id}]`, message: `reviewed=true 但 accents 未包含首发口音 ${missing.join(' / ')}（PRD 12.2 准入约束）` });
      }
      if (!w.image || !w.audio || !w.category) {
        errors.push({ file: 'vocabulary.json', path: `words[${w.id}]`, message: 'reviewed=true 但 image/audio/category 不齐全' });
      }
    }
  }
  return errors;
}

/* ---------- 文案校验（PRD 12.7） ---------- */
export function validateCopy(copyData) {
  const errors = [];
  for (const [key, entry] of Object.entries(copyData)) {
    if (key === '$schema') continue;
    if (!key.startsWith('copy.')) {
      errors.push({ file: 'copy.json', path: key, message: '键名必须以 copy. 开头（PRD 12.7 命名规范）' });
    }
    if (!entry?.reviewed) {
      errors.push({ file: 'copy.json', path: key, message: '文案未审核（reviewed=false），不得进入发布构建' });
    }
  }
  return errors;
}

/* ---------- 音频脚本 / 图片清单语义校验 ---------- */
export function validateAudioScripts(scripts, launchAccents = ['en-US', 'en-GB']) {
  const errors = [];
  const seen = new Set();
  for (const s of scripts) {
    const pair = `${s.audioId}|${s.accent}`;
    if (seen.has(pair)) {
      errors.push({ file: 'audio-scripts.json', path: `scripts[${s.audioId}/${s.accent}]`, message: '同一 audioId 同口音重复定义' });
    }
    seen.add(pair);
  }
  const byId = new Map();
  for (const s of scripts) {
    if (!byId.has(s.audioId)) byId.set(s.audioId, []);
    byId.get(s.audioId).push(s);
  }
  for (const [audioId, rows] of byId) {
    const accents = rows.map((r) => r.accent);
    for (const a of ['en-US', 'en-GB']) {
      if (!accents.includes(a)) {
        errors.push({ file: 'audio-scripts.json', path: `scripts[${audioId}]`, message: `缺少 ${a} 口音脚本（口音须成对记录，PRD 10.5）` });
      }
    }
    const approved = rows.filter((r) => r.status === 'approved');
    if (approved.length > 0) {
      const missing = launchAccents.filter((a) => !approved.some((r) => r.accent === a));
      if (missing.length > 0) {
        errors.push({ file: 'audio-scripts.json', path: `scripts[${audioId}]`, message: `首发口音 ${missing.join(' / ')} 未 approved（首发口音须全部 approved，PRD 12.7；首发口径见 LAUNCH_ACCENTS）` });
      }
    }
    const approvedVersions = new Set(approved.map((r) => r.version));
    if (approvedVersions.size > 1) {
      errors.push({ file: 'audio-scripts.json', path: `scripts[${audioId}]`, message: 'approved 口音版本不一致（PRD 12.7 版本号同步）' });
    }
  }
  return errors;
}

export function validateImageManifest(images) {
  const errors = [];
  const seen = new Set();
  for (const img of images) {
    if (seen.has(img.imageId)) {
      errors.push({ file: 'image-manifest.json', path: `images[${img.imageId}]`, message: 'imageId 重复' });
    }
    seen.add(img.imageId);
    const expected = `img_${img.categoryId}_${img.wordId ?? ''}_v${img.version}.png`;
    if (img.file !== expected) {
      errors.push({ file: 'image-manifest.json', path: `images[${img.imageId}]`, message: `命名不符合 12.6 规范: ${img.file}（应为 ${expected}）` });
    }
    if (!/^img_[A-Z0-9]+_[a-z0-9_]+_v\d+\.png$/.test(img.file)) {
      errors.push({ file: 'image-manifest.json', path: `images[${img.imageId}]`, message: `文件名格式非法: ${img.file}` });
    }
  }
  return errors;
}

/* ---------- 总入口：读取全部内容文件并校验 ---------- */
export function runContentValidation(contentDir, schemaDir) {
  const ajv = new Ajv({ allErrors: true, strict: false });
  const errors = [];
  const warnings = [];

  const readJson = (name) => JSON.parse(readFileSync(join(contentDir, name), 'utf8'));
  const vocabData = readJson('vocabulary.json');
  const kpData = readJson('knowledge-points.json');
  const curriculumData = readJson('curriculum.json');
  const copyData = JSON.parse(readFileSync(join(contentDir, '..', 'copy.json'), 'utf8'));
  const audioData = readJson('audio-scripts.json');
  const imageData = readJson('image-manifest.json');

  // 1. Schema 校验（失败须报出文件、路径与原因）
  errors.push(...validateWithSchema(ajv, join(schemaDir, 'vocabulary.schema.json'), vocabData, 'vocabulary.json'));
  errors.push(...validateWithSchema(ajv, join(schemaDir, 'knowledge-points.schema.json'), kpData, 'knowledge-points.json'));
  errors.push(...validateWithSchema(ajv, join(schemaDir, 'curriculum.schema.json'), curriculumData, 'curriculum.json'));
  errors.push(...validateWithSchema(ajv, join(schemaDir, 'copy.schema.json'), copyData, 'copy.json'));
  errors.push(...validateWithSchema(ajv, join(schemaDir, 'audio-scripts.schema.json'), audioData, 'audio-scripts.json'));
  errors.push(...validateWithSchema(ajv, join(schemaDir, 'image-manifest.schema.json'), imageData, 'image-manifest.json'));

  // 2. 语义校验（Schema 无法表达的约束）
  errors.push(...findDuplicateWords(vocabData.words));
  errors.push(...validateVocabularySemantics(vocabData, LAUNCH_ACCENTS));
  errors.push(...checkPrerequisiteIntegrity(kpData.points));
  errors.push(...validateCopy(copyData));
  errors.push(...validateAudioScripts(audioData.scripts, LAUNCH_ACCENTS));
  errors.push(...validateImageManifest(imageData.images));

  const kpIds = new Set(kpData.points.map((p) => p.id));
  const vocabIds = new Set(vocabData.words.map((w) => w.id));
  const wordIdToVocab = new Map(vocabData.words.map((w) => [w.id, w]));
  errors.push(
    ...validateCurriculum(curriculumData, {
      knowledgePointIds: kpIds,
      vocabIds,
      audioScripts: audioData.scripts,
      imageManifest: imageData.images,
      wordIdToVocab,
    }),
  );

  // 3. 词库总量（分批阶段仅提示）
  if (vocabData.complete !== true && vocabData.words.length > 0) {
    warnings.push(`vocabulary.json: 当前批次 ${vocabData.words.length} 词（complete=false，全量 ${TOTAL_WORD_COUNT} 词校验在全量上线时执行）`);
  }

  return { errors, warnings };
}
