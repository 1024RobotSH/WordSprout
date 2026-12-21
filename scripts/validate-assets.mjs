/**
 * validate:assets —— 资产校验门禁（PRD 12.8）
 * - approved 状态的音频/图片必须存在物理文件且命名符合 12.5 / 12.6
 * - 音频清单每个资源 ID 均须保留 en-US 与 en-GB 两条记录行；approved 行须覆盖全部首发口音
 *   （LAUNCH_ACCENTS，决策 2026-12-18 / PRD V2.3.1 第 17 条）且版本号同步
 * - PWA 图标与自托管字体必须就位（10.8 / 10.11）
 * 未审核（draft/pending）内容允许缺失文件（分批生产期），但不得进入 production 构建（由 validate:content 把关引用）。
 *
 * 用法：node scripts/validate-assets.mjs
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];

const imageManifest = JSON.parse(readFileSync(join(root, 'src/data/curriculum/image-manifest.json'), 'utf8'));
const audioScripts = JSON.parse(readFileSync(join(root, 'src/data/curriculum/audio-scripts.json'), 'utf8'));

// 1. 图片清单：approved 必须存在物理文件（public/images/），且记录素材来源与许可证
for (const img of imageManifest.images) {
  if (img.status !== 'approved') continue;
  const file = join(root, 'public', 'images', img.file);
  if (!existsSync(file)) {
    errors.push(`image-manifest.json → images[${img.imageId}]: approved 图片缺失物理文件 public/images/${img.file}`);
  }
  if (!img.source || !img.license) {
    errors.push(`image-manifest.json → images[${img.imageId}]: approved 图片必须记录 source 与 license（素材合规）`);
  }
}

// 2. 音频脚本：approved 必须存在物理文件（public/audio/，命名 12.5：
//    {类型}_{内容}_{口音}_{版本}.{扩展名}）；approved 行须覆盖全部首发口音、版本同步
//    （双口音口径 LAUNCH_ACCENTS，2026-12-21 决策；en-US 与 en-GB 均须 approved）
const LAUNCH_ACCENTS = ['en-US', 'en-GB'];
const byId = new Map();
for (const s of audioScripts.scripts) {
  if (!byId.has(s.audioId)) byId.set(s.audioId, []);
  byId.get(s.audioId).push(s);
}
for (const [audioId, rows] of byId) {
  const approved = rows.filter((r) => r.status === 'approved');
  if (approved.length === 0) continue;
  const missing = LAUNCH_ACCENTS.filter((a) => !approved.some((r) => r.accent === a));
  if (missing.length > 0) {
    errors.push(`audio-scripts.json → scripts[${audioId}]: 首发口音 ${missing.join(' / ')} 未 approved（首发口径见 PRD V2.3.1 第 17 条）`);
  }
  const versions = new Set(approved.map((r) => r.version));
  if (versions.size > 1) {
    errors.push(`audio-scripts.json → scripts[${audioId}]: approved 口音版本不一致 ${[...versions].join(' / ')}（PRD 12.7 版本号同步）`);
  }
  for (const s of approved) {
    const version = s.version;
    const fileName = `${s.type}_${audioId}_${s.accent}_v${version}.m4a`;
    const file = join(root, 'public', 'audio', fileName);
    if (!existsSync(file)) {
      errors.push(`audio-scripts.json → scripts[${audioId}/${s.accent}]: approved 音频缺失物理文件 public/audio/${fileName}`);
    }
  }
}

// 3. PWA 图标（PRD 10.8）：icon-*.png 与 favicon-32.png 必须就位
const requiredIcons = [
  'icon-192.png', 'icon-512.png', 'icon-maskable-512.png',
  'icon-180.png', 'icon-167.png', 'icon-152.png', 'icon-120.png', 'icon-76.png', 'icon-40.png',
];
for (const icon of requiredIcons) {
  if (!existsSync(join(root, 'public', 'icons', icon))) {
    errors.push(`public/icons/${icon}: 缺失（PRD 10.8 图标资源清单）`);
  }
}
if (!existsSync(join(root, 'public', 'favicon-32.png'))) {
  errors.push('public/favicon-32.png: 缺失');
}

// 4. 自托管字体（PRD 10.11：不引用在线字体）
const requiredFonts = ['nunito-var.woff2', 'andika-400.woff2', 'andika-700.woff2'];
for (const font of requiredFonts) {
  if (!existsSync(join(root, 'src', 'assets', 'fonts', font))) {
    errors.push(`src/assets/fonts/${font}: 缺失（自托管字体，禁止在线字体）`);
  }
}

if (errors.length > 0) {
  console.error(`[validate:assets] ${errors.length} 个错误：`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
const approvedCount = imageManifest.images.filter((i) => i.status === 'approved').length
  + audioScripts.scripts.filter((s) => s.status === 'approved').length;
console.log(
  `[validate:assets] 通过：图标 / 字体就位；已审核资产 ${approvedCount} 条（draft 资产在内容生产期不校验物理文件）`,
);
