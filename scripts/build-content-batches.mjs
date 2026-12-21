/**
 * 由 docs/word-candidates.csv 生成内容批次 JSON（content-batches/*.json）。
 * - 补全 176 个缺少释义 / 分类 / Emoji 的拼读词与高频词
 * - 跳过与现有词库重复或复数变体冲突的候选
 * - 生成 L3 5 个新单元、L4 8 节新课程、L5 4 篇新故事及对应知识点 / 关卡更新
 *
 * 用法：node scripts/build-content-batches.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const updatedAt = '2026-12-21T00:00:00+08:00';

/* 缺少 meaningZh / category / emoji 的候选词人工补全（词 → [中文释义, 分类, Emoji]） */
const ANNOTATIONS = {
  // L2 CVC
  bat: ['蝙蝠', 'C08', '🦇'], mat: ['垫子', 'C22', '🟫'], fan: ['风扇', 'C22', '🌀'],
  can: ['能；会', 'C21', '💪'], man: ['男人', 'C14', '👨'], tag: ['标签', 'C02', '🏷️'],
  mad: ['生气的', 'C23', '😠'], tip: ['尖端', 'C24', '☝️'], dip: ['蘸', 'C21', '🥄'],
  dig: ['挖', 'C21', '⛏️'], lid: ['盖子', 'C18', '🫙'], hid: ['躲藏', 'C21', '🙈'],
  bin: ['垃圾桶', 'C18', '🗑️'], fin: ['鱼鳍', 'C08', '🦈'], win: ['赢', 'C21', '🏆'],
  peg: ['木钉', 'C18', '📌'], men: ['男人们', 'C14', '👬'], net: ['网', 'C17', '🥅'],
  wet: ['湿的', 'C24', '💧'], jet: ['喷气式飞机', 'C13', '✈️'], pet: ['宠物', 'C08', '🐾'],
  get: ['得到', 'C21', '🤲'], dot: ['点', 'C04', '🔘'], lot: ['许多', 'C24', '🔢'],
  top: ['顶部', 'C25', '🔝'], mop: ['拖把', 'C18', '🧹'], hop: ['单脚跳', 'C21', '🦘'],
  pop: ['爆裂声', 'C21', '💥'], box: ['盒子', 'C22', '📦'], nod: ['点头', 'C21', '🙂'],
  rod: ['棍子', 'C17', '🪄'], cut: ['剪；切', 'C21', '✂️'], hut: ['小屋', 'C20', '🛖'],
  fun: ['有趣的', 'C24', '😄'], gun: ['枪', 'C17', '🔫'], bun: ['小圆面包', 'C12', '🥯'],
  mud: ['泥巴', 'C19', '🟫'], bug: ['虫子', 'C09', '🐛'], rug: ['地毯', 'C22', '🧶'],
  // L3 ch / sh / th / ng / ck / qu / blends
  chip: ['薯条', 'C12', '🍟'], chop: ['砍；切碎', 'C21', '🪓'], chin: ['下巴', 'C15', '😀'],
  chess: ['国际象棋', 'C17', '♟️'], chest: ['胸部', 'C15', '🫀'], lunch: ['午餐', 'C12', '🍱'],
  much: ['许多', 'C24', '➕'], rich: ['富有的', 'C24', '💰'], such: ['这样的', 'C24', '🔍'],
  chat: ['聊天', 'C21', '💬'], dish: ['盘子', 'C18', '🍽️'], wish: ['愿望', 'C23', '🌠'],
  wash: ['洗', 'C21', '🚿'], shell: ['贝壳', 'C19', '🐚'], brush: ['刷子', 'C02', '🖌️'],
  flash: ['闪光', 'C19', '⚡'], crash: ['碰撞', 'C21', '💥'], thin: ['瘦的', 'C24', '🪶'],
  thick: ['厚的', 'C24', '🧱'], path: ['小路', 'C20', '🛤️'], moth: ['飞蛾', 'C09', '🦋'],
  math: ['数学', 'C26', '➗'], this: ['这个', 'C25', '👇'], that: ['那个', 'C25', '👉'],
  then: ['然后', 'C07', '➡️'], them: ['他们（宾格）', 'C14', '👥'], with: ['和……一起', 'C01', '🤝'],
  wing: ['翅膀', 'C09', '🪽'], bang: ['砰的一声', 'C21', '💥'], hang: ['悬挂', 'C21', '🪝'],
  thing: ['东西；事情', 'C24', '🔹'], spring: ['春天', 'C07', '🌱'], lock: ['锁', 'C22', '🔐'],
  kick: ['踢', 'C21', '🦶'], pack: ['打包', 'C21', '🧳'], neck: ['脖子', 'C15', '🧣'],
  sick: ['生病的', 'C23', '🤒'], pick: ['采摘；挑选', 'C21', '🤏'], quit: ['停止；离开', 'C21', '⏹️'],
  squid: ['鱿鱼', 'C08', '🦑'], quest: ['探险；寻找', 'C21', '🧭'], liquid: ['液体', 'C12', '🧪'],
  step: ['脚步；台阶', 'C21', '👣'], trip: ['旅行', 'C13', '🗺️'], flag: ['旗帜', 'C17', '🚩'],
  spin: ['旋转', 'C21', '🔄'], plan: ['计划', 'C26', '📋'],
  // L4 Magic E + vowel teams
  lake: ['湖', 'C19', '🏞️'], game: ['游戏', 'C17', '🎲'], make: ['制作', 'C21', '🛠️'],
  late: ['迟到的', 'C24', '🕰️'], line: ['线；排队', 'C04', '➖'], time: ['时间', 'C07', '⏱️'],
  nice: ['友好的；好的', 'C24', '👍'], slide: ['滑梯', 'C17', '🛝'], rope: ['绳子', 'C17', '🪢'],
  note: ['笔记；便条', 'C02', '📝'], hole: ['洞', 'C19', '🕳️'], hope: ['希望', 'C23', '💫'],
  June: ['六月', 'C07', '📆'], tune: ['曲调', 'C17', '🎶'], huge: ['巨大的', 'C24', '🐋'],
  mule: ['骡子', 'C08', '🐴'], use: ['使用', 'C21', '🔧'], rain: ['雨', 'C05', '🌧️'],
  tail: ['尾巴', 'C08', '🐒'], goat: ['山羊', 'C08', '🐐'], feet: ['脚（复数）', 'C15', '🦶'],
  seed: ['种子', 'C19', '🌰'], girl: ['女孩', 'C14', '👧'],
  // L5 story words
  said: ['说（过去式）', 'C21', '🗣️'], was: ['是（过去式）', 'C26', '🔤'], they: ['他们', 'C14', '👥'],
  were: ['是（过去式）', 'C26', '🔤'], where: ['哪里', 'C25', '❓'], what: ['什么', 'C25', '❓'],
  who: ['谁', 'C14', '🙋'], why: ['为什么', 'C25', '🤔'], how: ['怎样', 'C25', '🤷'],
  come: ['来', 'C21', '➡️'], some: ['一些', 'C24', '🔹'], once: ['一次', 'C06', '1️⃣'],
  little: ['小的', 'C24', '🐣'], again: ['再一次', 'C07', '🔁'],
  // Dolch/Fry sight words
  a: ['一个', 'C26', '🔤'], an: ['一个（元音前）', 'C26', '🅰️'], the: ['这个；那个', 'C26', '🔤'],
  and: ['和', 'C26', '➕'], is: ['是', 'C26', '🟰'], are: ['是', 'C26', '🟣'],
  am: ['是', 'C26', '🙋'], I: ['我', 'C14', '🙋'], you: ['你', 'C14', '👉'],
  he: ['他', 'C14', '👦'], she: ['她', 'C14', '👧'], it: ['它', 'C14', '💠'],
  we: ['我们', 'C14', '👥'], my: ['我的', 'C14', '🙋'], your: ['你的', 'C14', '🙋'],
  his: ['他的', 'C14', '👦'], her: ['她的', 'C14', '👧'], our: ['我们的', 'C14', '👨‍👩‍👧'],
  their: ['他们的', 'C14', '👥'], these: ['这些', 'C25', '👇'], those: ['那些', 'C25', '👉'],
  when: ['什么时候', 'C07', '🕒'], see: ['看见', 'C21', '👀'], like: ['喜欢', 'C23', '❤️'],
  go: ['去', 'C21', '➡️'], stand: ['站立', 'C21', '🧍'], help: ['帮助', 'C21', '🤝'],
  will: ['将会', 'C21', '🔮'], do: ['做', 'C21', '✔️'], have: ['有', 'C21', '👐'],
  has: ['有', 'C21', '👐'], had: ['有（过去式）', 'C21', '📜'], be: ['是；成为', 'C26', '⚪'],
  been: ['是（过去分词）', 'C26', '⏳'], very: ['非常', 'C24', '⭐'], too: ['也；太', 'C24', '➕'],
  all: ['全部', 'C24', '💯'], many: ['许多', 'C24', '🔢'], good: ['好的', 'C24', '👍'],
  bad: ['坏的', 'C24', '👎'], not: ['不', 'C24', '🚫'], at: ['在', 'C25', '🎯'],
  to: ['到；向', 'C25', '👉'], for: ['为了；给', 'C25', '🎁'], from: ['从', 'C25', '⬅️'],
  by: ['在旁边；通过', 'C25', '🔗'], of: ['……的', 'C25', '🔗'], or: ['或者', 'C26', '🔀'],
  but: ['但是', 'C26', '↪️'], if: ['如果', 'C26', '❔'], so: ['所以', 'C26', '🔜'],
  than: ['比', 'C26', '⚖️'], as: ['作为；像', 'C26', '🟰'],
};

/* Twemoji 无对应图案的 CSV Emoji 替换为可用图案 */
const EMOJI_OVERRIDES = { rectangle: '🟦' };

/* L5 新故事 8 个 story_word 归属（kp:story.s5–s8） */
const STORY_WORD_TO_STORY = {
  little: 's5', again: 's5',
  said: 's6', come: 's6',
  where: 's7', were: 's7',
  once: 's8', some: 's8',
};

/* L3 新单元的 15 个拓展拼读词 → 新知识点 */
const L3_LESSON_WORD_KP = {
  dish: 'kp:phonics.digraph.sh_words', wish: 'kp:phonics.digraph.sh_words', wash: 'kp:phonics.digraph.sh_words',
  chop: 'kp:phonics.digraph.ch_words', chin: 'kp:phonics.digraph.ch_words', chess: 'kp:phonics.digraph.ch_words',
  moth: 'kp:phonics.digraph.th_words', math: 'kp:phonics.digraph.th_words', with: 'kp:phonics.digraph.th_words',
  wing: 'kp:phonics.digraph.ng_words', bang: 'kp:phonics.digraph.ng_words', spring: 'kp:phonics.digraph.ng_words',
  lock: 'kp:phonics.digraph.ck_words', kick: 'kp:phonics.digraph.ck_words', pack: 'kp:phonics.digraph.ck_words',
};

const slugify = (word) =>
  word
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

const normalizeWord = (word) => word.trim().toLowerCase().replace(/\s+/g, ' ');
const isPluralVariant = (a, b) => a === `${b}s` || b === `${a}s` || a === `${b}es` || b === `${a}es`;

function parseCsv(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
  const header = lines[0].split(',');
  return lines.slice(1).map((line) => {
    const cells = line.split(',');
    const row = {};
    header.forEach((h, i) => {
      row[h] = cells[i] ?? '';
    });
    return row;
  });
}

function decodableAtFor(row) {
  const rule = row.phonicsRule || '';
  if (L3_LESSON_WORD_KP[row.word]) return L3_LESSON_WORD_KP[row.word];
  if (/^L2 CVC/.test(rule)) return 'kp:phonics.cvc';
  if (/^L3 ch/.test(rule)) return 'kp:phonics.digraph.ch';
  if (/^L3 sh/.test(rule)) return 'kp:phonics.digraph.sh';
  if (/^L3 th/.test(rule)) return 'kp:phonics.digraph.th';
  if (/^L3 ng/.test(rule)) return 'kp:phonics.digraph.ng';
  if (/^L3 ck/.test(rule)) return 'kp:phonics.digraph.ck';
  if (/^L3 qu/.test(rule)) return 'kp:phonics.digraph.qu';
  if (/^L3 blends/.test(rule)) return 'kp:phonics.blend';
  if (/^L4 magic e \(a_e\)/.test(rule)) return 'kp:phonics.magic_e_a';
  if (/^L4 magic e \(i_e\)/.test(rule)) return 'kp:phonics.magic_e_i';
  if (/^L4 magic e \(o_e\)/.test(rule)) return 'kp:phonics.magic_e_o';
  if (/^L4 magic e \(u_e\)/.test(rule)) return 'kp:phonics.magic_e_u';
  if (/^L4 vowel teams/.test(rule)) return 'kp:phonics.vowel_teams';
  return '';
}

const vocabData = JSON.parse(readFileSync(join(root, 'src/data/curriculum/vocabulary.json'), 'utf8'));
const existingWords = vocabData.words.map((w) => w.word);
const existingKeys = existingWords.map(normalizeWord);
const existingImageById = Object.fromEntries(vocabData.words.map((w) => [w.id, w.image]));
const rows = parseCsv(readFileSync(join(root, 'docs/word-candidates.csv'), 'utf8'));
const candidates = rows.filter((r) => r.status === 'candidate');

const newWords = [];
const newWordMeta = new Map();
const skipped = [];
const allKeys = [...existingKeys];
const allIds = new Set(vocabData.words.map((w) => w.id));

for (const row of candidates) {
  const key = normalizeWord(row.word);
  const conflict = allKeys.some((k) => k === key || isPluralVariant(key, k));
  const id = `word_${slugify(row.word)}`;
  if (conflict || allIds.has(id)) {
    skipped.push(row.word);
    continue;
  }
  allKeys.push(key);
  allIds.add(id);

  const ann = ANNOTATIONS[row.word];
  const meaningZh = row.meaningZh || ann?.[0] || '';
  const category = row.category || ann?.[1] || '';
  const emoji = EMOJI_OVERRIDES[row.word] || row.emoji || ann?.[2] || '';
  if (!meaningZh || !category || !emoji) {
    throw new Error(`候选词缺少释义/分类/Emoji: ${row.word}`);
  }

  let vocabularyType = row.vocabularyType || 'listening_only';
  let decodableAt = '';
  if (STORY_WORD_TO_STORY[row.word]) {
    vocabularyType = 'story_word';
  } else if (vocabularyType === 'decodable') {
    decodableAt = decodableAtFor(row);
    if (!decodableAt && /^L5 story words/.test(row.phonicsRule || '')) {
      vocabularyType = 'taught_sight_word';
    }
    if (!decodableAt && vocabularyType === 'decodable') {
      throw new Error(`可解码候选词缺少规则映射: ${row.word} (${row.phonicsRule})`);
    }
  }

  const meta = { id, word: row.word, meaningZh, category, emoji, vocabularyType, decodableAt, level: Number(row.level) };
  newWords.push({
    id,
    word: row.word,
    meaningZh,
    category,
    emoji,
    vocabularyType,
    decodableAt,
  });
  newWordMeta.set(id, meta);
}

function wordKpFor(meta) {
  const story = STORY_WORD_TO_STORY[meta.word];
  const isStory = Boolean(story);
  return {
    id: `kp:word.${meta.id}`,
    domain: 'word',
    skill: isStory ? 'reading' : 'listening',
    title: isStory ? `读懂 ${meta.word}` : `听懂 ${meta.word}`,
    level: meta.level,
    prerequisites: isStory ? [`kp:story.${story}`] : meta.decodableAt ? [meta.decodableAt] : [],
    checkpoint: false,
    refId: meta.id,
  };
}

function imgOf(wordId) {
  if (existingImageById[wordId]) return existingImageById[wordId];
  const meta = newWordMeta.get(wordId);
  if (!meta) throw new Error(`找不到词汇图片: ${wordId}`);
  return `img_${meta.category}_${wordId}_v1`;
}

function splitBatches(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

const wordKps = newWords.map((w) => wordKpFor(newWordMeta.get(w.id)));
const wordBatches = splitBatches(newWords, 218).map((words, index) => ({
  batchId: `words-pool-${index + 1}`,
  description: `全量词库批次 ${index + 1}：来自 docs/word-candidates.csv 的候选词与词知识点`,
  updatedAt,
  words,
  knowledgePoints: wordKps.filter((kp) => words.some((w) => `kp:word.${w.id}` === kp.id)),
}));

/* ---------- L3：5 个新单元 / 5 节新课 / 15 个新词 ---------- */
function listenActivity(lessonId, slug, wordId, optionWordIds) {
  return {
    activityId: `act-${lessonId}-listen-${slug}`,
    lessonId,
    gCode: 'G01',
    type: 'listen_choose_image',
    difficulty: 2,
    knowledgePointIds: [`kp:word.${wordId}`],
    primarySkill: 'listening',
    promptAudio: `word_${wordId.replace(/^word_/, '')}`,
    options: optionWordIds.map(imgOf),
    answer: imgOf(wordId),
    feedback: { correct: 'Great listening!', retry: 'Listen one more time.' },
    hintSteps: ['replay_prompt', 'narrow_options'],
    config: {},
  };
}

function chooseActivity(lessonId, slug, wordId, optionWords, answerWord) {
  return {
    activityId: `act-${lessonId}-choose-${slug}`,
    lessonId,
    gCode: 'G02',
    type: 'look_choose_word',
    difficulty: 2,
    knowledgePointIds: [`kp:word.${wordId}`],
    primarySkill: 'reading',
    promptImage: imgOf(wordId),
    options: optionWords,
    answer: answerWord ?? wordId.replace(/^word_/, ''),
    feedback: { correct: 'Well done!', retry: "Let's try again." },
    hintSteps: ['replay_prompt', 'narrow_options'],
    config: {},
  };
}

function huntActivity(lessonId, slug, targetIds, optionIds) {
  return {
    activityId: `act-${lessonId}-hunt-${slug}`,
    lessonId,
    gCode: 'G18',
    type: 'word_hunt_plus',
    difficulty: 2,
    knowledgePointIds: targetIds.map((id) => `kp:word.${id}`),
    primarySkill: 'listening',
    promptAudio: `word_${targetIds[0].replace(/^word_/, '')}`,
    feedback: { correct: 'You found them all!', retry: 'Listen and look again.' },
    hintSteps: ['replay_prompt', 'narrow_options'],
    config: { targets: targetIds.map(imgOf), options: optionIds.map(imgOf) },
  };
}

const l3Defs = [
  {
    unitId: 'u3-8', lessonId: 'l3-8-1', order: 8,
    title: 'More sh Words', titleZh: '二合字母 sh 拓展',
    kp: 'kp:phonics.digraph.sh_words', prereq: 'kp:phonics.digraph.sh',
    kpTitle: '二合字母 sh 拓展词',
    words: ['dish', 'wish', 'wash'],
    parentTip: '复习 sh /ʃ/，读一读 dish、wish、wash。',
    teachingScript: '① 复习 sh /ʃ/；② 拼读 dish / wish / wash；③ 活动：听音寻图与看图选词。',
    reviewPlan: '次日复习：sh 拼读 dish / wish / wash。',
  },
  {
    unitId: 'u3-9', lessonId: 'l3-9-1', order: 9,
    title: 'More ch Words', titleZh: '二合字母 ch 拓展',
    kp: 'kp:phonics.digraph.ch_words', prereq: 'kp:phonics.digraph.ch',
    kpTitle: '二合字母 ch 拓展词',
    words: ['chop', 'chin', 'chess'],
    parentTip: '复习 ch /tʃ/，读一读 chop、chin、chess。',
    teachingScript: '① 复习 ch /tʃ/；② 拼读 chop / chin / chess；③ 活动：听音寻图与看图选词。',
    reviewPlan: '次日复习：ch 拼读 chop / chin / chess。',
  },
  {
    unitId: 'u3-10', lessonId: 'l3-10-1', order: 10,
    title: 'More th Words', titleZh: '二合字母 th 拓展',
    kp: 'kp:phonics.digraph.th_words', prereq: 'kp:phonics.digraph.th',
    kpTitle: '二合字母 th 拓展词',
    words: ['moth', 'math', 'with'],
    parentTip: '复习 th /θ/，读一读 moth、math、with。',
    teachingScript: '① 复习 th /θ/；② 拼读 moth / math / with；③ 活动：听音寻图与看图选词。',
    reviewPlan: '次日复习：th 拼读 moth / math / with。',
  },
  {
    unitId: 'u3-11', lessonId: 'l3-11-1', order: 11,
    title: 'More ng Words', titleZh: '二合字母 ng 拓展',
    kp: 'kp:phonics.digraph.ng_words', prereq: 'kp:phonics.digraph.ng',
    kpTitle: '二合字母 ng 拓展词',
    words: ['wing', 'bang', 'spring'],
    parentTip: '复习 ng /ŋ/，读一读 wing、bang、spring。',
    teachingScript: '① 复习 ng /ŋ/；② 拼读 wing / bang / spring；③ 活动：听音寻图与看图选词。',
    reviewPlan: '次日复习：ng 拼读 wing / bang / spring。',
  },
  {
    unitId: 'u3-12', lessonId: 'l3-12-1', order: 12,
    title: 'More ck Words', titleZh: '二合字母 ck 拓展',
    kp: 'kp:phonics.digraph.ck_words', prereq: 'kp:phonics.digraph.ck',
    kpTitle: '二合字母 ck 拓展词',
    words: ['lock', 'kick', 'pack'],
    parentTip: '复习 ck /k/，读一读 lock、kick、pack。',
    teachingScript: '① 复习 ck /k/；② 拼读 lock / kick / pack；③ 活动：听音寻图与看图选词。',
    reviewPlan: '次日复习：ck 拼读 lock / kick / pack。',
  },
];

const l3KnowledgePoints = [];
const l3Units = [];
const l3Lessons = [];
for (const def of l3Defs) {
  const wordIds = def.words.map((w) => `word_${slugify(w)}`);
  l3KnowledgePoints.push({
    id: def.kp, domain: 'phonics', skill: 'phonics', title: def.kpTitle, level: 3,
    prerequisites: [def.prereq], checkpoint: true,
  });
  l3Units.push({
    id: def.unitId, level: 3, title: def.title, titleZh: def.titleZh, order: def.order,
    lessonIds: [def.lessonId], checkpointIds: [def.kp],
  });
  l3Lessons.push({
    lessonId: def.lessonId,
    title: def.title,
    level: 3,
    unitId: def.unitId,
    order: 1,
    estimatedMinutes: 10,
    learningObjectives: [def.kp, ...wordIds.map((id) => `kp:word.${id}`)],
    primarySkills: ['phonics'],
    secondarySkills: ['reading', 'listening'],
    prerequisites: [def.prereq],
    parentTip: def.parentTip,
    teachingScript: def.teachingScript,
    vocabulary: wordIds,
    graphemes: [def.kp.includes('sh') ? 'sh' : def.kp.includes('ch') ? 'ch' : def.kp.includes('th') ? 'th' : def.kp.includes('ng') ? 'ng' : 'ck'],
    phonemes: [],
    media: {},
    activities: [
      listenActivity(def.lessonId, slugify(def.words[0]), wordIds[0], wordIds),
      chooseActivity(def.lessonId, slugify(def.words[1]), wordIds[1], def.words, def.words[1]),
    ],
    answerFeedback: {},
    completionCriteria: { minActivitiesCompleted: 2, allowRetry: true },
    reviewPlan: def.reviewPlan,
    contentReview: { status: 'draft', reviewer: null, reviewedAt: null, version: '0.1.0' },
  });
}

const l3Batch = {
  batchId: 'l3-units-batch',
  description: 'L3 扩充到 12 单元：新增 sh/ch/th/ng/ck 拓展单元与 15 个可解码词',
  updatedAt,
  knowledgePoints: l3KnowledgePoints,
  units: l3Units,
  lessons: l3Lessons,
  levelUpdates: [
    {
      level: 3,
      unitCount: 12,
      lessonCount: 14,
      plannedWordCount: 42,
      checkpointIds: [
        'kp:phonics.digraph.sh', 'kp:phonics.digraph.ch', 'kp:phonics.digraph.th',
        'kp:phonics.digraph.ng', 'kp:phonics.digraph.ck', 'kp:phonics.digraph.qu',
        'kp:phonics.blend', 'kp:phonics.digraph.sh_words', 'kp:phonics.digraph.ch_words',
        'kp:phonics.digraph.th_words', 'kp:phonics.digraph.ng_words', 'kp:phonics.digraph.ck_words',
      ],
      description: '二合字母 sh·ch·th·ng·ck·qu、辅音连缀与拓展练习 · 12 单元 14 课（2026-12-21 批次）',
    },
  ],
};

/* ---------- L4：8 节新课（4 单元 × 2 课），覆盖 23 个新词 ---------- */
const l4Defs = [
  {
    lessonId: 'l4-1-2', unitId: 'u4-1', order: 2, title: 'More a_e Words',
    objectives: ['kp:phonics.magic_e_a'],
    prereq: ['kp:phonics.magic_e_a'],
    words: ['lake', 'game', 'make'],
    parentTip: '继续读 a_e 单词：lake、game、make，注意 a 读字母名。',
    teachingScript: '① 复习 a_e /eɪ/；② 认读 lake、game、make；③ 活动：听音寻图、看图选词、单词寻宝进阶。',
    reviewPlan: '次日复习：a_e 认读 lake / game / make。',
    huntOptions: ['word_lake', 'word_make', 'word_game', 'word_cake', 'word_gate', 'word_name'],
  },
  {
    lessonId: 'l4-1-3', unitId: 'u4-1', order: 3, title: 'a_e & Vowel Teams',
    objectives: ['kp:phonics.magic_e_a', 'kp:phonics.vowel_teams'],
    prereq: ['kp:phonics.magic_e_a', 'kp:phonics.vowel_teams'],
    words: ['late', 'rain', 'tail'],
    parentTip: '对比 a_e 与 ai：late、rain、tail，感受长音 /eɪ/。',
    teachingScript: '① 复习 a_e 与 ai 的长音 /eɪ/；② 认读 late、rain、tail；③ 活动：听音寻图、看图选词、单词寻宝进阶。',
    reviewPlan: '次日复习：a_e 与 ai 认读 late / rain / tail。',
    huntOptions: ['word_rain', 'word_tail', 'word_late', 'word_cake', 'word_gate', 'word_lake'],
  },
  {
    lessonId: 'l4-2-2', unitId: 'u4-2', order: 2, title: 'More i_e Words',
    objectives: ['kp:phonics.magic_e_i'],
    prereq: ['kp:phonics.magic_e_i'],
    words: ['line', 'time', 'nice'],
    parentTip: '继续读 i_e 单词：line、time、nice，注意 i 读字母名。',
    teachingScript: '① 复习 i_e /aɪ/；② 认读 line、time、nice；③ 活动：听音寻图、看图选词、单词寻宝进阶。',
    reviewPlan: '次日复习：i_e 认读 line / time / nice。',
    huntOptions: ['word_line', 'word_nice', 'word_time', 'word_bike', 'word_kite', 'word_five'],
  },
  {
    lessonId: 'l4-2-3', unitId: 'u4-2', order: 3, title: 'i_e & Vowel Teams',
    objectives: ['kp:phonics.magic_e_i', 'kp:phonics.vowel_teams'],
    prereq: ['kp:phonics.magic_e_i', 'kp:phonics.vowel_teams'],
    words: ['slide', 'feet', 'seed'],
    parentTip: '对比 i_e 与 ee：slide、feet、seed，感受长音 /aɪ/ 与 /iː/。',
    teachingScript: '① 复习 i_e 与 ee；② 认读 slide、feet、seed；③ 活动：听音寻图、看图选词、单词寻宝进阶。',
    reviewPlan: '次日复习：i_e 与 ee 认读 slide / feet / seed。',
    huntOptions: ['word_slide', 'word_seed', 'word_feet', 'word_bike', 'word_kite', 'word_line'],
  },
  {
    lessonId: 'l4-3-2', unitId: 'u4-3', order: 2, title: 'More o_e Words',
    objectives: ['kp:phonics.magic_e_o'],
    prereq: ['kp:phonics.magic_e_o'],
    words: ['rope', 'note', 'hole'],
    parentTip: '继续读 o_e 单词：rope、note、hole，注意 o 读字母名。',
    teachingScript: '① 复习 o_e /əʊ/；② 认读 rope、note、hole；③ 活动：听音寻图、看图选词、单词寻宝进阶。',
    reviewPlan: '次日复习：o_e 认读 rope / note / hole。',
    huntOptions: ['word_rope', 'word_hole', 'word_note', 'word_home', 'word_rose', 'word_bone'],
  },
  {
    lessonId: 'l4-3-3', unitId: 'u4-3', order: 3, title: 'o_e & Vowel Teams',
    objectives: ['kp:phonics.magic_e_o', 'kp:phonics.vowel_teams'],
    prereq: ['kp:phonics.magic_e_o', 'kp:phonics.vowel_teams'],
    words: ['hope', 'goat', 'girl'],
    parentTip: '对比 o_e 与 oa：hope、goat、girl，感受长音 /əʊ/。',
    teachingScript: '① 复习 o_e 与 oa；② 认读 hope、goat、girl；③ 活动：听音寻图、看图选词、单词寻宝进阶。',
    reviewPlan: '次日复习：o_e 与 oa 认读 hope / goat / girl。',
    huntOptions: ['word_hope', 'word_girl', 'word_goat', 'word_home', 'word_rose', 'word_rope'],
  },
  {
    lessonId: 'l4-4-2', unitId: 'u4-4', order: 2, title: 'More u_e Words',
    objectives: ['kp:phonics.magic_e_u'],
    prereq: ['kp:phonics.magic_e_u'],
    words: ['June', 'tune', 'huge'],
    parentTip: '继续读 u_e 单词：June、tune、huge，注意 u 读字母名。',
    teachingScript: '① 复习 u_e /juː/；② 认读 June、tune、huge；③ 活动：听音寻图、看图选词、单词寻宝进阶。',
    reviewPlan: '次日复习：u_e 认读 June / tune / huge。',
    huntOptions: ['word_june', 'word_huge', 'word_tune', 'word_cube', 'word_cute', 'word_tube'],
  },
  {
    lessonId: 'l4-4-3', unitId: 'u4-4', order: 3, title: 'u_e Review',
    objectives: ['kp:phonics.magic_e_u'],
    prereq: ['kp:phonics.magic_e_u'],
    words: ['mule', 'use', 'cube'],
    parentTip: '复习 u_e：读一读 mule、use、cube，并和旧词比一比。',
    teachingScript: '① 复习 u_e /juː/；② 认读 mule、use、cube；③ 活动：听音寻图、看图选词、单词寻宝进阶。',
    reviewPlan: '次日复习：u_e 认读 mule / use / cube。',
    huntOptions: ['word_mule', 'word_use', 'word_cube', 'word_cute', 'word_tube', 'word_june'],
  },
];

const l4Lessons = l4Defs.map((def) => {
  const wordIds = def.words.map((w) => `word_${slugify(w)}`);
  const wordSlugs = def.words.map(slugify);
  const kpIds = [...def.objectives, ...wordIds.map((id) => `kp:word.${id}`)];
  return {
    lessonId: def.lessonId,
    title: def.title,
    level: 4,
    unitId: def.unitId,
    order: def.order,
    estimatedMinutes: 12,
    learningObjectives: kpIds,
    primarySkills: ['phonics'],
    secondarySkills: ['listening', 'reading'],
    prerequisites: def.prereq,
    parentTip: def.parentTip,
    teachingScript: def.teachingScript,
    vocabulary: wordIds,
    graphemes: [],
    phonemes: [],
    media: {},
    activities: [
      listenActivity(def.lessonId, wordSlugs[0], wordIds[0], wordIds),
      chooseActivity(def.lessonId, wordSlugs[1], wordIds[1], def.words, def.words[1]),
      huntActivity(def.lessonId, def.lessonId.replace(/^l4-/, ''), [wordIds[0], wordIds[2]], def.huntOptions),
    ],
    answerFeedback: {},
    completionCriteria: { minActivitiesCompleted: 2, allowRetry: true },
    reviewPlan: def.reviewPlan,
    contentReview: { status: 'draft', reviewer: null, reviewedAt: null, version: '0.1.0' },
  };
});

const l4Batch = {
  batchId: 'l4-lessons-batch',
  description: 'L4 扩充到 12 课：4 个 Magic E 单元各新增 2 课，并覆盖长元音组合词',
  updatedAt,
  knowledgePoints: [
    {
      id: 'kp:phonics.vowel_teams', domain: 'phonics', skill: 'phonics',
      title: '长元音组合 ai / ee / oa / ir', level: 4,
      prerequisites: ['kp:phonics.magic_e_a'], checkpoint: true,
    },
  ],
  lessons: l4Lessons,
  levelUpdates: [
    {
      level: 4,
      unitCount: 4,
      lessonCount: 12,
      plannedWordCount: 35,
      checkpointIds: [
        'kp:phonics.magic_e_a', 'kp:phonics.magic_e_i', 'kp:phonics.magic_e_o',
        'kp:phonics.magic_e_u', 'kp:phonics.vowel_teams',
      ],
      description: 'Magic E（a_e / i_e / o_e / u_e）与长元音组合 · 4 单元 12 课（2026-12-21 批次）',
    },
  ],
};

/* ---------- L5：4 篇新故事（4 单元 × 2 课），8 个 story_word ---------- */
function storyReadActivity(lessonId, storyKp, wordIds, pages, question) {
  return {
    activityId: `act-${lessonId}-read`,
    lessonId,
    gCode: 'G15',
    type: 'story_explorer',
    difficulty: 3,
    knowledgePointIds: [storyKp, ...wordIds.map((id) => `kp:word.${id}`)],
    primarySkill: 'reading',
    feedback: { correct: 'Great reading!', retry: 'Read the story again.' },
    hintSteps: ['replay_prompt', 'narrow_options'],
    config: { pages, question },
  };
}

function sequenceActivity(lessonId, storyKp, wordIds, tiles) {
  return {
    activityId: `act-${lessonId}-sequence`,
    lessonId,
    gCode: 'G14',
    type: 'story_sequence',
    difficulty: 2,
    knowledgePointIds: [storyKp, ...wordIds.map((id) => `kp:word.${id}`)],
    primarySkill: 'reading',
    feedback: { correct: 'Great story order!', retry: 'Think about the story order.' },
    hintSteps: ['replay_prompt', 'narrow_options'],
    config: { tiles },
  };
}

function rolePlayActivity(lessonId, storyKp, wordIds, options, answer, sceneEmoji, sceneText) {
  return {
    activityId: `act-${lessonId}-roleplay`,
    lessonId,
    gCode: 'G22',
    type: 'role_play',
    difficulty: 2,
    knowledgePointIds: [storyKp, ...wordIds.map((id) => `kp:word.${id}`)],
    primarySkill: 'speaking',
    options,
    answer,
    feedback: { correct: 'Great job!', retry: 'Think about the scene.' },
    hintSteps: ['replay_prompt', 'narrow_options'],
    config: { sceneEmoji, sceneText },
  };
}

const l5Defs = [
  {
    lessonId: 'l5-1-2', unitId: 'u5-1', order: 2, storyKp: 'kp:story.s5',
    storyNo: 's5', title: 'The Little Seed', titleZh: '故事：小种子',
    words: ['little', 'again'],
    prereq: ['kp:story.s4', 'kp:phonics.digraph.sh', 'kp:phonics.magic_e_o'],
    storyKpTitle: '绘本阅读：小种子（little / again）',
    parentTip: '读故事，认读 little、again，看种子怎样长大。',
    teachingScript: '① 看图说说种子需要什么；② 逐页共读，认读 little、again；③ 回答理解题；④ 活动：绘本阅读、故事排序。',
    pages: [
      { emoji: '🌰', text: 'A little seed rests in the mud.', imageId: 'img_S06_story_s5_p1_v1' },
      { emoji: '🌧️', text: 'The sun shines and the rain falls.', imageId: 'img_S06_story_s5_p2_v1' },
      { emoji: '🌱', text: 'A green shoot pushes up. It grows and grows.' },
      { emoji: '🌸', text: 'Little leaves open again and again. What a pretty flower!' },
    ],
    question: { prompt: 'What grows from the seed?', options: ['flower', 'boat', 'kite'], answer: 'flower' },
    second: () => sequenceActivity('l5-1-2', 'kp:story.s5', ['word_little', 'word_again'], [
      { emoji: '🌰', label: 'seed', order: 1 },
      { emoji: '🌧️', label: 'rain', order: 2 },
      { emoji: '🌸', label: 'flower', order: 3 },
    ]),
    graphemes: ['ee', 'a_e', 'sh', 'ng'], phonemes: ['/iː/', '/eɪ/', '/ʃ/', '/ŋ/'],
    reviewPlan: '次日复习：重读故事，认读 little / again，按顺序复述种子生长。',
  },
  {
    lessonId: 'l5-2-2', unitId: 'u5-2', order: 2, storyKp: 'kp:story.s6',
    storyNo: 's6', title: 'Come Home, Cat', titleZh: '故事：回家吧，小猫',
    words: ['said', 'come'],
    prereq: ['kp:story.s5', 'kp:phonics.magic_e_a', 'kp:phonics.magic_e_o'],
    storyKpTitle: '绘本阅读：回家吧，小猫（said / come）',
    parentTip: '读故事，认读 said、come，练习说 Come home!。',
    teachingScript: '① 看图说说小猫在哪里；② 逐页共读，认读 said、come；③ 回答理解题；④ 活动：绘本阅读、情景角色扮演。',
    pages: [
      { emoji: '🐱', text: 'A little cat sits by the gate.', imageId: 'img_S07_story_s6_p1_v1' },
      { emoji: '👩', text: "The cat is sad. 'Come home,' said Mum.", imageId: 'img_S07_story_s6_p2_v1' },
      { emoji: '🐱', text: "The cat runs to Mum. 'Here I am!' said the cat." },
      { emoji: '😊', text: 'Mum and the cat smile. They play in the sun.' },
    ],
    question: { prompt: "Who said 'Come home'?", options: ['Mum', 'cat', 'king'], answer: 'Mum' },
    second: () => rolePlayActivity('l5-2-2', 'kp:story.s6', ['word_said', 'word_come'],
      ['Come home!', 'Bye!', 'Splash!'], 'Come home!', '🐱',
      'The cat is by the gate. What does Mum say?'),
    graphemes: ['a_e', 'o_e', 'ai', 'ee'], phonemes: ['/eɪ/', '/əʊ/'],
    reviewPlan: '次日复习：重读故事，认读 said / come，练习说 Come home!。',
  },
  {
    lessonId: 'l5-3-2', unitId: 'u5-3', order: 2, storyKp: 'kp:story.s7',
    storyNo: 's7', title: 'Where Is the Bone?', titleZh: '故事：骨头在哪里？',
    words: ['where', 'were'],
    prereq: ['kp:story.s6', 'kp:phonics.magic_e_i', 'kp:phonics.magic_e_o'],
    storyKpTitle: '绘本阅读：骨头在哪里？（where / were）',
    parentTip: '读故事，认读 where、were，帮小狗找骨头。',
    teachingScript: '① 看图预测骨头在哪里；② 逐页共读，认读 where、were；③ 回答理解题；④ 活动：绘本阅读、故事排序。',
    pages: [
      { emoji: '🐶', text: 'A dog looks for his bone. Where is it?', imageId: 'img_S08_story_s7_p1_v1' },
      { emoji: '🛏️', text: 'He looks under the bed. He looks by the door.', imageId: 'img_S08_story_s7_p2_v1' },
      { emoji: '🧒', text: 'The kids were in the garden. They had a bone.' },
      { emoji: '🦴', text: "The dog runs to the kids. 'Here is my bone!'" },
    ],
    question: { prompt: 'Where is the bone?', options: ['garden', 'bed', 'box'], answer: 'garden' },
    second: () => sequenceActivity('l5-3-2', 'kp:story.s7', ['word_where', 'word_were'], [
      { emoji: '🐶', label: 'dog', order: 1 },
      { emoji: '🛏️', label: 'bed', order: 2 },
      { emoji: '🦴', label: 'bone', order: 3 },
    ]),
    graphemes: ['i_e', 'o_e', 'ar', 'or'], phonemes: ['/aɪ/', '/əʊ/'],
    reviewPlan: '次日复习：重读故事，认读 where / were，按顺序复述找骨头。',
  },
  {
    lessonId: 'l5-4-2', unitId: 'u5-4', order: 2, storyKp: 'kp:story.s8',
    storyNo: 's8', title: 'Once in the Snow', titleZh: '故事：雪地里的一次相遇',
    words: ['once', 'some'],
    prereq: ['kp:story.s7', 'kp:phonics.magic_e_u', 'kp:phonics.digraph.ng'],
    storyKpTitle: '绘本阅读：雪地里的一次相遇（once / some）',
    parentTip: '读故事，认读 once、some，学会说 Thank you!。',
    teachingScript: '① 看图说说雪地里的小鸟；② 逐页共读，认读 once、some；③ 回答理解题；④ 活动：绘本阅读、情景角色扮演。',
    pages: [
      { emoji: '🐦', text: 'Once, a little bird sat in the snow.', imageId: 'img_S09_story_s8_p1_v1' },
      { emoji: '🧒', text: 'A kid gives her some seeds.', imageId: 'img_S09_story_s8_p2_v1' },
      { emoji: '🌰', text: "'Thank you!' said the bird. She eats the seeds." },
      { emoji: '🎵', text: 'The bird sings. Once again, she is happy!' },
    ],
    question: { prompt: 'What does the kid give the bird?', options: ['seeds', 'cake', 'milk'], answer: 'seeds' },
    second: () => rolePlayActivity('l5-4-2', 'kp:story.s8', ['word_once', 'word_some'],
      ['Thank you!', 'Go away!', 'Splash!'], 'Thank you!', '🐦',
      'The kid gives the bird some seeds. What does the bird say?'),
    graphemes: ['u_e', 'ng', 'ee'], phonemes: ['/juː/', '/ŋ/', '/iː/'],
    reviewPlan: '次日复习：重读故事，认读 once / some，练习说 Thank you!。',
  },
];

const l5KnowledgePoints = l5Defs.map((def) => ({
  id: def.storyKp,
  domain: 'story',
  skill: 'reading',
  title: def.storyKpTitle,
  level: 5,
  prerequisites: def.prereq,
  checkpoint: true,
}));

const l5Lessons = l5Defs.map((def) => {
  const wordIds = def.words.map((w) => `word_${slugify(w)}`);
  return {
    lessonId: def.lessonId,
    title: def.title,
    level: 5,
    unitId: def.unitId,
    order: def.order,
    estimatedMinutes: 15,
    learningObjectives: [def.storyKp, ...wordIds.map((id) => `kp:word.${id}`)],
    primarySkills: ['reading'],
    secondarySkills: ['listening', 'speaking'],
    prerequisites: def.prereq,
    parentTip: def.parentTip,
    teachingScript: def.teachingScript,
    vocabulary: wordIds,
    graphemes: def.graphemes,
    phonemes: def.phonemes,
    media: {},
    activities: [
      storyReadActivity(def.lessonId, def.storyKp, wordIds, def.pages, def.question),
      def.second(),
    ],
    answerFeedback: {},
    completionCriteria: { minActivitiesCompleted: 2, allowRetry: true },
    reviewPlan: def.reviewPlan,
    contentReview: { status: 'draft', reviewer: null, reviewedAt: null, version: '0.1.0' },
  };
});

const l5Batch = {
  batchId: 'l5-stories-batch',
  description: 'L5 扩充到 8 篇原创短故事：4 单元各新增 1 课与 2 个 story_word',
  updatedAt,
  knowledgePoints: l5KnowledgePoints,
  units: l5Defs.map((def) => ({ id: def.unitId, checkpointIds: [def.storyKp] })),
  lessons: l5Lessons,
  levelUpdates: [
    {
      level: 5,
      unitCount: 4,
      lessonCount: 8,
      plannedWordCount: 16,
      checkpointIds: [
        'kp:story.s1', 'kp:story.s2', 'kp:story.s3', 'kp:story.s4',
        'kp:story.s5', 'kp:story.s6', 'kp:story.s7', 'kp:story.s8',
      ],
      description: '原创可解码短故事 · 4 单元 8 课（2026-12-21 批次）',
    },
  ],
};

const outputs = [
  ...wordBatches.map((b) => [`content-batches/${b.batchId}.json`, b]),
  ['content-batches/l3-units-batch.json', l3Batch],
  ['content-batches/l4-lessons-batch.json', l4Batch],
  ['content-batches/l5-stories-batch.json', l5Batch],
];

for (const [path, data] of outputs) {
  writeFileSync(join(root, path), `${JSON.stringify(data, null, 2)}\n`);
}

console.log(`[build-batches] 新增词汇 ${newWords.length}，跳过冲突候选 ${skipped.length}（${skipped.join(', ')}）`);
console.log(`[build-batches] 词库预计总数 ${vocabData.words.length + newWords.length}`);
console.log(`[build-batches] 生成文件：${outputs.map(([p]) => p).join(', ')}`);
