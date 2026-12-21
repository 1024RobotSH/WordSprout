/**
 * 资产体积与构建性能测量（对照 PRD 10.10 性能预算 / 离线包 ≤50MB）
 * 用法：npm run measure:assets（先 npm run build 以测量 dist）
 */
import { existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p));
    else out.push({ path: p, size: st.size, ext: extname(name).toLowerCase() });
  }
  return out;
}

const sum = (files) => files.reduce((s, f) => s + f.size, 0);
const mb = (n) => `${(n / 1024 / 1024).toFixed(2)} MB`;
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

const audio = walk(join(root, 'public/audio'));
const images = walk(join(root, 'public/images'));
const fonts = walk(join(root, 'public/fonts'));
const dist = walk(join(root, 'dist'));
const distAssets = dist.filter((f) => f.path.includes(`${join('dist', 'assets')}`));
const jsAssets = distAssets.filter((f) => f.ext === '.js');
const cssAssets = distAssets.filter((f) => f.ext === '.css');

const topDist = [...distAssets].sort((a, b) => b.size - a.size).slice(0, 10).map((f) => ({
  file: relative(join(root, 'dist'), f.path).replace(/\\/g, '/'),
  size: f.size,
  gzip: gzipSync(readFileSync(f.path)).length,
}));

const report = {
  measuredAt: new Date().toISOString(),
  public: {
    audio: { files: audio.length, bytes: sum(audio), human: mb(sum(audio)) },
    images: { files: images.length, bytes: sum(images), human: mb(sum(images)) },
    fonts: { files: fonts.length, bytes: sum(fonts), human: kb(sum(fonts)) },
    totalBytes: sum(audio) + sum(images) + sum(fonts),
    totalHuman: mb(sum(audio) + sum(images) + sum(fonts)),
  },
  dist: existsSync(join(root, 'dist'))
    ? {
        files: dist.length,
        totalBytes: sum(dist),
        totalHuman: mb(sum(dist)),
        jsFiles: jsAssets.length,
        jsBytes: sum(jsAssets),
        jsHuman: mb(sum(jsAssets)),
        cssBytes: sum(cssAssets),
        cssHuman: kb(sum(cssAssets)),
        topAssets: topDist,
      }
    : null,
  budget: {
    offlineTargetMB: 50,
    publicAssetsWithinTarget: sum(audio) + sum(images) + sum(fonts) <= 50 * 1024 * 1024,
  },
};

writeFileSync(join(root, 'docs/asset-metrics.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');

console.log('[measure] public/audio :', report.public.audio.files, 'files,', report.public.audio.human);
console.log('[measure] public/images:', report.public.images.files, 'files,', report.public.images.human);
console.log('[measure] public/fonts :', report.public.fonts.files, 'files,', report.public.fonts.human);
console.log('[measure] public total :', report.public.totalHuman, `(预算 50MB: ${report.budget.publicAssetsWithinTarget ? 'PASS' : 'FAIL'})`);
if (report.dist) {
  console.log('[measure] dist total   :', report.dist.totalHuman, `(JS ${report.dist.jsHuman}, CSS ${report.dist.cssHuman})`);
  for (const a of topDist.slice(0, 5)) console.log(`  - ${a.file}: ${kb(a.size)} (gzip ${kb(a.gzip)})`);
}
console.log('[measure] 报告写入 docs/asset-metrics.json');
