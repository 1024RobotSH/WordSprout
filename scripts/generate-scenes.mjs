/**
 * 故事页场景图生成管线（Twemoji + SVG 拼装，零预算方案）
 *
 * 用 Twemoji CC-BY 4.0 SVG 元素 + 手写 SVG 背景（海面 / 商店等主题）拼装 512×512 场景插画：
 *   - 写入 public/images/{file}
 *   - 在 image-manifest.json 中新增/更新条目（source=twemoji-svg，记录许可与署名）
 *   - 默认置 pending；加 --approve 才置 approved（前端只展示 approved）
 *
 * 用法：
 *   node scripts/generate-scenes.mjs [--only=img_S01_story_sh_p1_v1] [--force] [--approve] [--dry-run]
 *   环境变量：IMAGE_CDN_BASE（同 generate-images.mjs，默认 jsDelivr Twemoji）
 */
import { Resvg } from '@resvg/resvg-js';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = join(root, 'src/data/curriculum/image-manifest.json');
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

/** 故事页场景定义：elements 坐标以 512×512 画布为准（x/y 为中心点） */
const SCENES = [
  {
    imageId: 'img_S01_story_sh_p1_v1',
    categoryId: 'S01',
    wordId: 'story_sh_p1',
    theme: 'sea',
    elements: [{ emoji: '🚢', x: 256, y: 285, size: 280 }],
  },
  {
    imageId: 'img_S01_story_sh_p2_v1',
    categoryId: 'S01',
    wordId: 'story_sh_p2',
    theme: 'sea',
    elements: [
      { emoji: '🚢', x: 165, y: 245, size: 200 },
      { emoji: '🐟', x: 372, y: 372, size: 150 },
    ],
  },
  {
    imageId: 'img_S01_story_sh_p3_v1',
    categoryId: 'S01',
    wordId: 'story_sh_p3',
    theme: 'shop',
    elements: [
      { emoji: '🏪', x: 256, y: 300, size: 290 },
      { emoji: '🌳', x: 66, y: 382, size: 120 },
      { emoji: '☀️', x: 430, y: 82, size: 90 },
    ],
  },
  {
    imageId: 'img_S02_story_s1_p1_v1',
    categoryId: 'S02',
    wordId: 'story_s1_p1',
    theme: 'sea',
    elements: [
      { emoji: '🦆', x: 200, y: 300, size: 200 },
      { emoji: '🪷', x: 382, y: 392, size: 110 },
    ],
  },
  {
    imageId: 'img_S02_story_s1_p2_v1',
    categoryId: 'S02',
    wordId: 'story_s1_p2',
    theme: 'sea',
    elements: [
      { emoji: '🐸', x: 230, y: 330, size: 200 },
      { emoji: '💦', x: 392, y: 214, size: 120 },
    ],
  },
  {
    imageId: 'img_S03_story_s2_p1_v1',
    categoryId: 'S03',
    wordId: 'story_s2_p1',
    theme: 'shop',
    elements: [
      { emoji: '🤴', x: 200, y: 292, size: 200 },
      { emoji: '🥧', x: 372, y: 362, size: 130 },
    ],
  },
  {
    imageId: 'img_S03_story_s2_p2_v1',
    categoryId: 'S03',
    wordId: 'story_s2_p2',
    theme: 'shop',
    elements: [
      { emoji: '🍰', x: 222, y: 322, size: 200 },
      { emoji: '👑', x: 392, y: 178, size: 120 },
    ],
  },
  {
    imageId: 'img_S04_story_s3_p1_v1',
    categoryId: 'S04',
    wordId: 'story_s3_p1',
    theme: 'shop',
    elements: [
      { emoji: '🚲', x: 210, y: 320, size: 210 },
      { emoji: '🧒', x: 390, y: 252, size: 140 },
      { emoji: '☀️', x: 72, y: 82, size: 90 },
    ],
  },
  {
    imageId: 'img_S04_story_s3_p2_v1',
    categoryId: 'S04',
    wordId: 'story_s3_p2',
    theme: 'shop',
    elements: [
      { emoji: '🪁', x: 300, y: 200, size: 200 },
      { emoji: '🐶', x: 130, y: 382, size: 130 },
    ],
  },
  {
    imageId: 'img_S05_story_s4_p1_v1',
    categoryId: 'S05',
    wordId: 'story_s4_p1',
    theme: 'shop',
    elements: [
      { emoji: '🐶', x: 220, y: 330, size: 200 },
      { emoji: '🌷', x: 402, y: 372, size: 100 },
    ],
  },
  {
    imageId: 'img_S05_story_s4_p2_v1',
    categoryId: 'S05',
    wordId: 'story_s4_p2',
    theme: 'shop',
    elements: [
      { emoji: '🏠', x: 200, y: 300, size: 220 },
      { emoji: '🧒', x: 400, y: 352, size: 140 },
      { emoji: '🌹', x: 80, y: 402, size: 90 },
    ],
  },
  {
    imageId: 'img_S06_story_s5_p1_v1',
    categoryId: 'S06',
    wordId: 'story_s5_p1',
    theme: 'shop',
    elements: [
      { emoji: '🌰', x: 240, y: 330, size: 190 },
      { emoji: '🟫', x: 256, y: 420, size: 140 },
    ],
  },
  {
    imageId: 'img_S06_story_s5_p2_v1',
    categoryId: 'S06',
    wordId: 'story_s5_p2',
    theme: 'shop',
    elements: [
      { emoji: '🌱', x: 260, y: 350, size: 210 },
      { emoji: '🌧️', x: 130, y: 130, size: 140 },
      { emoji: '☀️', x: 410, y: 100, size: 100 },
    ],
  },
  {
    imageId: 'img_S07_story_s6_p1_v1',
    categoryId: 'S07',
    wordId: 'story_s6_p1',
    theme: 'shop',
    elements: [
      { emoji: '🐱', x: 200, y: 330, size: 190 },
      { emoji: '🚪', x: 390, y: 280, size: 150 },
    ],
  },
  {
    imageId: 'img_S07_story_s6_p2_v1',
    categoryId: 'S07',
    wordId: 'story_s6_p2',
    theme: 'shop',
    elements: [
      { emoji: '👩', x: 180, y: 300, size: 190 },
      { emoji: '🐱', x: 360, y: 360, size: 140 },
    ],
  },
  {
    imageId: 'img_S08_story_s7_p1_v1',
    categoryId: 'S08',
    wordId: 'story_s7_p1',
    theme: 'shop',
    elements: [
      { emoji: '🐶', x: 200, y: 320, size: 200 },
      { emoji: '🦴', x: 380, y: 360, size: 120 },
    ],
  },
  {
    imageId: 'img_S08_story_s7_p2_v1',
    categoryId: 'S08',
    wordId: 'story_s7_p2',
    theme: 'shop',
    elements: [
      { emoji: '🛏️', x: 180, y: 320, size: 180 },
      { emoji: '🚪', x: 390, y: 300, size: 150 },
    ],
  },
  {
    imageId: 'img_S09_story_s8_p1_v1',
    categoryId: 'S09',
    wordId: 'story_s8_p1',
    theme: 'shop',
    elements: [
      { emoji: '🐦', x: 230, y: 320, size: 180 },
      { emoji: '❄️', x: 390, y: 140, size: 130 },
    ],
  },
  {
    imageId: 'img_S09_story_s8_p2_v1',
    categoryId: 'S09',
    wordId: 'story_s8_p2',
    theme: 'shop',
    elements: [
      { emoji: '🧒', x: 180, y: 330, size: 180 },
      { emoji: '🌰', x: 370, y: 370, size: 130 },
    ],
  },
];

function twemojiCode(emoji) {
  const cps = [...emoji].map((ch) => ch.codePointAt(0));
  return cps.filter((cp) => cp !== 0xfe0f).map((cp) => cp.toString(16)).join('-');
}

async function fetchEmojiSvg(emoji) {
  const code = twemojiCode(emoji);
  const cachePath = join(cacheDir, `${code}.svg`);
  if (existsSync(cachePath)) return readFileSync(cachePath, 'utf8');
  const res = await fetch(`${CDN}/${code}.svg`);
  if (!res.ok) throw new Error(`Twemoji 无此图案 ${emoji}（${code}）：HTTP ${res.status}`);
  const svg = await res.text();
  writeFileSync(cachePath, svg);
  return svg;
}

function themeBackground(theme) {
  if (theme === 'shop') {
    return `
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#BEE7FF"/><stop offset="1" stop-color="#EAF8FF"/>
    </linearGradient>
    <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#BFE8A8"/><stop offset="1" stop-color="#8FCF7C"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#sky)"/>
  <rect y="356" width="512" height="156" fill="url(#grass)"/>
  <ellipse cx="256" cy="470" rx="210" ry="38" fill="#F3E2BE" opacity="0.85"/>`;
  }
  return `
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#BEE7FF"/><stop offset="1" stop-color="#EAF8FF"/>
    </linearGradient>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8AD4F0"/><stop offset="1" stop-color="#3E9FD1"/>
    </linearGradient>
  </defs>
  <rect width="512" height="300" fill="url(#sky)"/>
  <circle cx="430" cy="74" r="42" fill="#FFE38A"/>
  <rect y="276" width="512" height="236" fill="url(#sea)"/>
  <path d="M0 292 Q 64 272 128 292 T 256 292 T 384 292 T 512 292 V 512 H 0 Z" fill="#7CCBEA" opacity="0.8"/>
  <path d="M0 336 Q 64 316 128 336 T 256 336 T 384 336 T 512 336" stroke="#FFFFFF" stroke-width="6" fill="none" opacity="0.5"/>
  <path d="M0 398 Q 64 378 128 398 T 256 398 T 384 398 T 512 398" stroke="#FFFFFF" stroke-width="6" fill="none" opacity="0.35"/>`;
}

function buildSceneSvg(scene, emojiSvgs) {
  const elements = scene.elements
    .map(({ emoji, x, y, size }) => {
      const b64 = Buffer.from(emojiSvgs.get(emoji), 'utf8').toString('base64');
      return `<image x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" href="data:image/svg+xml;base64,${b64}"/>`;
    })
    .join('\n  ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs><clipPath id="clip"><rect width="512" height="512" rx="44"/></clipPath></defs>
  <g clip-path="url(#clip)">${themeBackground(scene.theme)}
  ${elements}
  </g>
</svg>`;
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
let generated = 0;
let skipped = 0;
let failed = 0;
let changed = false;

for (const scene of SCENES) {
  if (only.length > 0 && !only.includes(scene.imageId)) continue;
  const file = `img_${scene.categoryId}_${scene.wordId}_v1.png`;
  const outPath = join(outDir, file);
  const existing = manifest.images.find((i) => i.imageId === scene.imageId);
  if (existing?.status === 'approved' && !force) {
    skipped++;
    continue;
  }
  if (dryRun) {
    console.log(`[dry-run] ${scene.imageId} (${scene.theme}) → public/images/${file}`);
    continue;
  }
  try {
    const emojiSvgs = new Map();
    for (const el of scene.elements) {
      if (!emojiSvgs.has(el.emoji)) emojiSvgs.set(el.emoji, await fetchEmojiSvg(el.emoji));
    }
    const resvg = new Resvg(buildSceneSvg(scene, emojiSvgs), { fitTo: { mode: 'width', value: 512 } });
    writeFileSync(outPath, resvg.render().asPng());
    const entry = {
      imageId: scene.imageId,
      categoryId: scene.categoryId,
      wordId: scene.wordId,
      file,
      size: 512,
      status: approve ? 'approved' : 'pending',
      version: 1,
      source: 'twemoji-svg',
      license: 'CC-BY 4.0',
      attribution: 'Twemoji (https://github.com/jdecked/twemoji) + 原创 SVG 场景构图',
    };
    if (existing) Object.assign(existing, entry);
    else manifest.images.push(entry);
    changed = true;
    generated++;
    console.log(`[ok] ${file} (${scene.theme})`);
  } catch (e) {
    failed++;
    console.error(`[fail] ${scene.imageId}: ${e instanceof Error ? e.message : String(e)}`);
  }
}

if (changed) {
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`[scenes] 已更新 image-manifest.json（images=${manifest.images.length}）`);
}
console.log(`[scenes] 完成：生成 ${generated}，跳过 ${skipped}，失败 ${failed}`);
process.exitCode = failed > 0 ? 1 : 0;
