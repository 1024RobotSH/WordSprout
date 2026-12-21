/**
 * 词卡图片生成管线（替代人工绘制的零预算方案）
 *
 * 从开放许可素材（Twemoji CC-BY 4.0）按词库 emoji 批量生成 512×512 词卡 PNG：
 *   - 读取 vocabulary.json 的 emoji 与 image-manifest.json 的 wordId 映射
 *   - 拉取 Twemoji SVG → 组合奶油色圆角卡片 → resvg 栅格化为 512 PNG
 *   - 写入 public/images/{file}，清单记录 source / license / attribution
 *   - 默认置为 pending（待家长/教研抽检）；加 --approve 才置为 approved（前端只展示 approved）
 *
 * 场景图 / 故事插画：本脚本跳过无 wordId 的条目（由 SVG 拼装或公版插画另行制作后放入 public/images）。
 *
 * 用法：
 *   node scripts/generate-images.mjs [--only=img_xxx,img_yyy] [--force] [--approve] [--dry-run]
 *   环境变量：IMAGE_CDN_BASE（默认 jsDelivr Twemoji 地址，可换镜像/本地目录 URL）
 */
import { Resvg } from '@resvg/resvg-js';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = join(root, 'src/data/curriculum/image-manifest.json');
const vocabPath = join(root, 'src/data/curriculum/vocabulary.json');
const outDir = join(root, 'public', 'images');
const cacheDir = join(tmpdir(), 'wordsprout-emoji-cache');
mkdirSync(outDir, { recursive: true });
mkdirSync(cacheDir, { recursive: true });

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback = '') => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const only = opt('only', '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const force = flag('force');
const approve = flag('approve');
const dryRun = flag('dry-run');

const CDN =
  process.env.IMAGE_CDN_BASE || 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg';

/** emoji → Twemoji 文件名候选（优先去除 FE0F；部分 ZWJ 组合需要保留 FE0F） */
function twemojiCodes(emoji) {
  const cps = [...emoji].map((ch) => ch.codePointAt(0));
  const base = cps.filter((cp) => cp !== 0xfe0f).map((cp) => cp.toString(16)).join('-');
  const full = cps.map((cp) => cp.toString(16)).join('-');
  return full === base ? [base] : [base, full];
}

async function fetchEmojiSvg(emoji) {
  const codes = twemojiCodes(emoji);
  const cachePath = join(cacheDir, `${codes[0]}.svg`);
  if (existsSync(cachePath)) return readFileSync(cachePath, 'utf8');
  let lastStatus = 0;
  for (const code of codes) {
    const res = await fetch(`${CDN}/${code}.svg`);
    if (res.ok) {
      const svg = await res.text();
      writeFileSync(cachePath, svg);
      return svg;
    }
    lastStatus = res.status;
  }
  throw new Error(`Twemoji 无此图案 ${emoji}（${codes.join(' / ')}）：HTTP ${lastStatus}`);
}

function buildCardSvg(emojiSvg) {
  const b64 = Buffer.from(emojiSvg, 'utf8').toString('base64');
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFFDF6"/>
      <stop offset="1" stop-color="#FFF3D6"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="512" height="512" rx="104" fill="url(#bg)"/>
  <circle cx="430" cy="86" r="46" fill="#CDEBDD" opacity="0.7"/>
  <circle cx="86" cy="436" r="36" fill="#FBE3A8" opacity="0.8"/>
  <image x="76" y="76" width="360" height="360" href="data:image/svg+xml;base64,${b64}"/>
</svg>`;
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const vocab = JSON.parse(readFileSync(vocabPath, 'utf8')).words;
const byId = new Map(vocab.map((w) => [w.id, w]));

let generated = 0;
let skipped = 0;
let failed = 0;
let changed = false;

for (const img of manifest.images) {
  if (img.status === 'deprecated' || img.status === 'approved') continue;
  if (only.length > 0 && !only.includes(img.imageId)) continue;
  if (!img.wordId) {
    skipped++;
    continue;
  }
  const word = byId.get(img.wordId);
  if (!word?.emoji) {
    console.warn(`[skip] ${img.imageId}: 词库缺少 emoji（wordId=${img.wordId}）`);
    skipped++;
    continue;
  }
  const outPath = join(outDir, img.file);
  if (!force && existsSync(outPath) && img.status === 'pending') {
    skipped++;
    continue;
  }
  if (dryRun) {
    console.log(`[dry-run] ${img.imageId} ${word.emoji} → public/images/${img.file}`);
    continue;
  }
  try {
    const emojiSvg = await fetchEmojiSvg(word.emoji);
    const resvg = new Resvg(buildCardSvg(emojiSvg), { fitTo: { mode: 'width', value: img.size } });
    const png = resvg.render().asPng();
    writeFileSync(outPath, png);
    img.status = approve ? 'approved' : 'pending';
    img.source = 'twemoji';
    img.license = 'CC-BY 4.0';
    img.attribution = 'Twemoji (https://github.com/jdecked/twemoji)';
    changed = true;
    generated++;
    console.log(`[ok] ${img.file} (${word.word})`);
  } catch (e) {
    failed++;
    console.error(`[fail] ${img.imageId}: ${e instanceof Error ? e.message : String(e)}`);
  }
}

if (changed) {
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`[images] 已更新 image-manifest.json（pending=${manifest.images.filter((i) => i.status === 'pending').length} approved=${manifest.images.filter((i) => i.status === 'approved').length}）`);
}
console.log(`[images] 完成：生成 ${generated}，跳过 ${skipped}，失败 ${failed}`);
process.exitCode = failed > 0 ? 1 : 0;
