/**
 * 内容批次导入脚本
 * 读取 content-batches/*.json，把一批词 / 知识点 / 课程写入课程数据文件：
 *   vocabulary.json / knowledge-points.json / curriculum.json / audio-scripts.json / image-manifest.json
 * 资产（词图/音频）由后续 generate-images / generate-audio 生成并审核；
 * 审核通过后运行 `--review` 标记本批次词汇与课程为 reviewed。
 *
 * 用法：
 *   node scripts/apply-content-batch.mjs content-batches/xxx.json [--review] [--dry-run]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'src/data/curriculum');
const args = process.argv.slice(2);
const batchPath = args.find((a) => !a.startsWith('--'));
if (!batchPath) {
  console.error('用法: node scripts/apply-content-batch.mjs <batch.json> [--review] [--dry-run]');
  process.exit(1);
}
const review = args.includes('--review');
const dryRun = args.includes('--dry-run');
const batch = JSON.parse(readFileSync(join(root, batchPath), 'utf8'));
const now = batch.updatedAt || '2026-12-21T00:00:00+08:00';

const files = {
  vocab: join(dataDir, 'vocabulary.json'),
  kp: join(dataDir, 'knowledge-points.json'),
  curriculum: join(dataDir, 'curriculum.json'),
  audio: join(dataDir, 'audio-scripts.json'),
  images: join(dataDir, 'image-manifest.json'),
};
const vocab = JSON.parse(readFileSync(files.vocab, 'utf8'));
const kpData = JSON.parse(readFileSync(files.kp, 'utf8'));
const curriculum = JSON.parse(readFileSync(files.curriculum, 'utf8'));
const audio = JSON.parse(readFileSync(files.audio, 'utf8'));
const images = JSON.parse(readFileSync(files.images, 'utf8'));

let added = { words: 0, kps: 0, audio: 0, images: 0, lessons: 0 };

if (review) {
  let rw = 0;
  let rl = 0;
  for (const w of batch.words ?? []) {
    const row = vocab.words.find((x) => x.id === w.id);
    if (row) {
      row.reviewed = true;
      rw++;
    }
  }
  for (const l of batch.lessons ?? []) {
    const row = curriculum.lessons.find((x) => x.lessonId === l.lessonId);
    if (row) {
      row.contentReview = { status: 'reviewed', reviewer: 'batch-review', reviewedAt: now, version: '0.1.0' };
      rl++;
    }
  }
  if (!dryRun) {
    writeFileSync(files.vocab, `${JSON.stringify(vocab, null, 2)}\n`);
    writeFileSync(files.curriculum, `${JSON.stringify(curriculum, null, 2)}\n`);
  }
  console.log(`[batch] 审核标记：词汇 ${rw}，课程 ${rl}${dryRun ? '（dry-run）' : ''}`);
  process.exit(0);
}

for (const w of batch.words ?? []) {
  if (vocab.words.some((x) => x.id === w.id || x.word.toLowerCase() === w.word.toLowerCase())) continue;
  const imageId = w.imageId || `img_${w.category}_${w.id}_v1`;
  const audioId = w.audioId || `word_${w.id.replace(/^word_/, '')}`;
  vocab.words.push({
    id: w.id,
    word: w.word,
    meaningZh: w.meaningZh,
    category: w.category,
    image: imageId,
    audio: audioId,
    emoji: w.emoji ?? '',
    tags: w.tags ?? [],
    decodableAt: w.decodableAt ?? '',
    vocabularyType: w.vocabularyType ?? 'decodable',
    accents: ['en-US', 'en-GB'],
    reviewed: false,
  });
  added.words++;
  if (!images.images.some((x) => x.imageId === imageId)) {
    images.images.push({
      imageId,
      categoryId: w.category,
      wordId: w.id,
      file: `${imageId}.png`,
      size: 512,
      status: 'pending',
      version: 1,
    });
    added.images++;
  }
  for (const accent of ['en-US', 'en-GB']) {
    if (!audio.scripts.some((x) => x.audioId === audioId && x.accent === accent)) {
      audio.scripts.push({ audioId, type: 'word', text: w.word, accent, status: 'draft', version: 1 });
      added.audio++;
    }
  }
}

for (const k of batch.knowledgePoints ?? []) {
  if (kpData.points.some((x) => x.id === k.id)) continue;
  kpData.points.push({ ...k, updatedAt: now });
  added.kps++;
}

for (const l of batch.lessons ?? []) {
  if (curriculum.lessons.some((x) => x.lessonId === l.lessonId)) continue;
  curriculum.lessons.push({
    ...l,
    answerFeedback: l.answerFeedback ?? {},
    completionCriteria: l.completionCriteria ?? { minActivitiesCompleted: 1, allowRetry: true },
    contentReview: l.contentReview ?? { status: 'draft', reviewer: null, reviewedAt: null, version: '0.1.0' },
  });
  added.lessons++;
  const unit = curriculum.units.find((u) => u.id === l.unitId);
  if (unit && !unit.lessonIds.includes(l.lessonId)) {
    unit.lessonIds.push(l.lessonId);
    unit.updatedAt = now;
  }
  const level = curriculum.levels.find((lv) => lv.level === l.level);
  if (level) {
    level.lessonCount = curriculum.lessons.filter((x) => x.level === l.level).length;
  }
}

for (const unit of batch.units ?? []) {
  const existing = curriculum.units.find((u) => u.id === unit.id);
  if (existing) {
    const { id: _id, updatedAt: _updatedAt, ...rest } = unit;
    for (const [key, value] of Object.entries(rest)) {
      if ((key === 'lessonIds' || key === 'checkpointIds') && Array.isArray(value)) {
        existing[key] = [...new Set([...(existing[key] ?? []), ...value])];
      } else {
        existing[key] = value;
      }
    }
    existing.updatedAt = now;
    continue;
  }
  curriculum.units.push({ ...unit, updatedAt: now });
}

/* 关卡字段更新（schema 不允许 levels[].updatedAt，只更新白名单字段） */
const LEVEL_UPDATE_KEYS = ['title', 'titleZh', 'emoji', 'unitCount', 'lessonCount', 'plannedWordCount', 'checkpointIds', 'description'];
for (const upd of batch.levelUpdates ?? []) {
  const level = curriculum.levels.find((lv) => lv.level === upd.level);
  if (!level) continue;
  for (const key of LEVEL_UPDATE_KEYS) {
    if (Object.prototype.hasOwnProperty.call(upd, key)) level[key] = upd[key];
  }
}

if (!dryRun) {
  writeFileSync(files.vocab, `${JSON.stringify(vocab, null, 2)}\n`);
  writeFileSync(files.kp, `${JSON.stringify(kpData, null, 2)}\n`);
  writeFileSync(files.curriculum, `${JSON.stringify(curriculum, null, 2)}\n`);
  writeFileSync(files.audio, `${JSON.stringify(audio, null, 2)}\n`);
  writeFileSync(files.images, `${JSON.stringify(images, null, 2)}\n`);
}
console.log(`[batch] 导入完成${dryRun ? '（dry-run）' : ''}：`, added);
if (!dryRun) {
  console.log('[batch] 下一步：node scripts/generate-images.mjs --approve && node scripts/generate-audio.mjs --provider=piper --approve');
  console.log(`[batch] 资产审核通过后：node scripts/apply-content-batch.mjs ${batchPath} --review`);
}
void existsSync;
