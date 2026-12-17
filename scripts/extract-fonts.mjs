/**
 * 从 UI 设计稿（docs/WordSprout-UI-Kit.html）中提取内嵌的自托管字体。
 * UI 稿以 base64 data URI 内嵌了三种 OFL 许可字体：
 *  - Nunito（可变字重，拉丁子集）
 *  - Andika 400 / 700（教学字母体，单层 a / g）
 * 提取为 public/fonts/*.woff2，供 @font-face 引用。
 *
 * 用法：node scripts/extract-fonts.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'docs', 'WordSprout-UI-Kit.html'), 'utf8');

// @font-face 定义：依次为 Nunito、Andika 400、Andika 700（顺序与 UI 稿一致）
const FACE_RE = /@font-face\{font-family:'([^']+)';[^}]*?src:url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)\) format\('woff2'\)\}/g;
const OUT = {
  'Nunito': 'nunito-var.woff2',
  'Andika': null, // 有两条：400 与 700
};

const outDir = join(root, 'public', 'fonts');
mkdirSync(outDir, { recursive: true });

let andikaIndex = 0;
let match;
let count = 0;
while ((match = FACE_RE.exec(html)) !== null) {
  const [, family, b64] = match;
  let file;
  if (family === 'Nunito') {
    file = OUT[family];
  } else if (family === 'Andika') {
    file = andikaIndex === 0 ? 'andika-400.woff2' : 'andika-700.woff2';
    andikaIndex += 1;
  } else {
    console.warn(`[skip] unknown font family: ${family}`);
    continue;
  }
  const buf = Buffer.from(b64, 'base64');
  writeFileSync(join(outDir, file), buf);
  console.log(`[ok] ${file}  ${(buf.length / 1024).toFixed(1)} KB`);
  count += 1;
}

if (count !== 3) {
  console.error(`[error] expected 3 fonts, extracted ${count}`);
  process.exit(1);
}
console.log(`[done] ${count} fonts extracted to public/fonts/`);
