/**
 * 内容审核清单与审核标记工具
 * 用法：
 *   node scripts/audit-content.mjs                       # 生成 docs/pending-review.csv 并打印摘要
 *   node scripts/audit-content.mjs --vocab id1,id2 --lessons l1,l2   # 标记已审核
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'src/data/curriculum');
const files = {
  vocab: join(dataDir, 'vocabulary.json'),
  curriculum: join(dataDir, 'curriculum.json'),
  audio: join(dataDir, 'audio-scripts.json'),
  images: join(dataDir, 'image-manifest.json'),
};
const vocab = JSON.parse(readFileSync(files.vocab, 'utf8'));
const curriculum = JSON.parse(readFileSync(files.curriculum, 'utf8'));
const audio = JSON.parse(readFileSync(files.audio, 'utf8'));
const images = JSON.parse(readFileSync(files.images, 'utf8'));

const argv = process.argv.slice(2);
const getArg = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? (argv[i + 1] ?? '') : '';
};
const markVocab = getArg('--vocab').split(',').map((s) => s.trim()).filter(Boolean);
const markLessons = getArg('--lessons').split(',').map((s) => s.trim()).filter(Boolean);
const now = new Date().toISOString();

if (markVocab.length || markLessons.length) {
  let v = 0;
  let l = 0;
  for (const id of markVocab) {
    const row = vocab.words.find((w) => w.id === id);
    if (row) {
      row.reviewed = true;
      v++;
    } else console.warn(`[audit] 未找到词汇 ${id}`);
  }
  for (const id of markLessons) {
    const row = curriculum.lessons.find((x) => x.lessonId === id);
    if (row) {
      row.contentReview = { status: 'reviewed', reviewer: 'manual-review', reviewedAt: now, version: '0.1.0' };
      l++;
    } else console.warn(`[audit] 未找到课程 ${id}`);
  }
  writeFileSync(files.vocab, `${JSON.stringify(vocab, null, 2)}\n`);
  writeFileSync(files.curriculum, `${JSON.stringify(curriculum, null, 2)}\n`);
  console.log(`[audit] 已标记审核：词汇 ${v}，课程 ${l}`);
  process.exit(0);
}

const rows = [];
const pendingWords = vocab.words.filter((w) => !w.reviewed);
for (const w of pendingWords) {
  rows.push({
    type: 'vocabulary', id: w.id, name: w.word, category: w.category ?? '', detail: w.meaningZh ?? '',
    issue: w.emoji ? '待人工审核释义/分类/Emoji' : '待人工审核（无 Emoji）',
  });
}
const pendingLessons = curriculum.lessons.filter((l) => l.contentReview?.status !== 'reviewed');
for (const l of pendingLessons) {
  rows.push({
    type: 'lesson', id: l.lessonId, name: l.title, category: `L${l.level}`, detail: `${l.vocabulary?.length ?? 0} 词 / ${l.activities?.length ?? 0} 活动`,
    issue: '课程内容待人工审核',
  });
}
const pendingAudio = audio.scripts.filter((a) => a.status !== 'approved');
for (const a of pendingAudio) {
  rows.push({ type: 'audio', id: `${a.audioId}|${a.accent}`, name: a.text, category: a.type, detail: a.accent, issue: `状态 ${a.status}` });
}
const pendingImages = images.images.filter((i) => i.status !== 'approved');
for (const i of pendingImages) {
  rows.push({ type: 'image', id: i.imageId, name: i.file, category: i.categoryId ?? '', detail: '', issue: `状态 ${i.status}` });
}

const header = ['type', 'id', 'name', 'category', 'detail', 'issue'];
const esc = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = `\uFEFF${header.join(',')}\n${rows.map((r) => header.map((h) => esc(r[h])).join(',')).join('\n')}\n`;
mkdirSync(join(root, 'docs'), { recursive: true });
writeFileSync(join(root, 'docs/pending-review.csv'), csv, 'utf8');

console.log('[audit] 审核清单已写入 docs/pending-review.csv');
console.log(`词汇：${vocab.words.length - pendingWords.length}/${vocab.words.length} 已审，待审 ${pendingWords.length}`);
console.log(`课程：${curriculum.lessons.length - pendingLessons.length}/${curriculum.lessons.length} 已审，待审 ${pendingLessons.length}`);
console.log(`音频：${audio.scripts.length - pendingAudio.length}/${audio.scripts.length} approved，未审 ${pendingAudio.length}`);
console.log(`图片：${images.images.length - pendingImages.length}/${images.images.length} approved，未审 ${pendingImages.length}`);
console.log('[audit] 标记审核示例：node scripts/audit-content.mjs --vocab word_hello,word_cat --lessons l0-1-1');
