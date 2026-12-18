/**
 * audio:inventory —— 音频生产清单导出（PRD 12.5）
 * 从 audio-scripts.json 打印按类别分组的录制委托清单（audioId / 文本 / IPA / 口音 / 状态），
 * 供真人录音发包与进度跟踪使用；不产生文件副作用。
 *
 * 用法：node scripts/audio-inventory.mjs [--pending] [--approved]
 *   --pending   仅列出 draft/pending 状态（默认全部）
 *   --approved  仅列出 approved 状态
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const scripts = JSON.parse(readFileSync(join(root, 'src/data/curriculum/audio-scripts.json'), 'utf8')).scripts;

const onlyPending = process.argv.includes('--pending');
const onlyApproved = process.argv.includes('--approved');

const TYPE_LABEL = { phoneme: '音素', word: '单词', sentence: '句子', instruction: '指令', story: '故事' };
const STATUS_LABEL = { draft: '初稿', pending: '待核验', approved: '已通过', deprecated: '已废弃' };

const groups = new Map();
for (const s of scripts) {
  if (onlyPending && (s.status === 'approved' || s.status === 'deprecated')) continue;
  if (onlyApproved && s.status !== 'approved') continue;
  if (!groups.has(s.type)) groups.set(s.type, []);
  groups.get(s.type).push(s);
}

let total = 0;
for (const [type, rows] of groups) {
  const count = rows.length;
  total += count;
  console.log(`\n[${TYPE_LABEL[type] ?? type}] ${count} 条（${count / 2} 个内容 × 双口音）`);
  const seen = new Set();
  for (const r of rows) {
    if (seen.has(r.audioId)) continue;
    seen.add(r.audioId);
    const us = rows.find((x) => x.audioId === r.audioId && x.accent === 'en-US');
    const gb = rows.find((x) => x.audioId === r.audioId && x.accent === 'en-GB');
    const status = us?.status === gb?.status ? us?.status : `${us?.status ?? '—'}/${gb?.status ?? '—'}`;
    console.log(`  - ${r.audioId}  "${r.text}"${r.ipa ? `  ${r.ipa}` : ''}  [${STATUS_LABEL[status] ?? status}]`);
  }
}
console.log(`\n合计 ${total} 条（${total / 2} 个内容 × en-US/en-GB 两套）`);
console.log('录制与核验规范见 PRD 12.5；命名 {类型}_{audioId}_{口音}_{版本}.{扩展名}；音素逐条人工核验，禁止 TTS 进发布版。');
