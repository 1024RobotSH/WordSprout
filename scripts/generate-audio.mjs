/**
 * 正式音频生成管线（替代人工录音的零预算方案）
 *
 * 支持两种本地/在线 TTS 提供方，按 audio-scripts.json 批量生成静态音频文件：
 *   - piper（推荐，本地开源离线）：推荐用 uv 安装 piper-tts 1.9+
 *       uv tool install piper-tts --python 3.12
 *       （注意：GitHub rhasspy/piper 的旧版 Windows 独立 exe 已过时，实测会报
 *        "aɪ is not a single codepoint"，请使用上面的 piper-tts 包）
 *       模型可从 HuggingFace rhasspy/piper-voices 下载（国内可换 hf-mirror.com 镜像）：
 *         en/en_US/amy/medium/en_US-amy-medium.onnx(.json)
 *         en/en_GB/alan/medium/en_GB-alan-medium.onnx(.json)
 *       设置环境变量：
 *         PIPER_BIN         piper 可执行文件路径（默认 piper，uv 安装后在 ~/.local/bin）
 *         PIPER_MODEL_US    en-US 模型 .onnx 路径（如 en_US-amy-medium.onnx）
 *         PIPER_MODEL_GB    en-GB 模型 .onnx 路径（如 en_GB-alan-medium.onnx）
 *   - edge（可选，在线）：需安装 edge-tts（pip install edge-tts）与 ffmpeg
 *       环境变量 EDGE_TTS_BIN（默认 edge-tts）、EDGE_VOICE_US / EDGE_VOICE_GB
 *   - 转码：--approve 需要 ffmpeg（环境变量 FFMPEG_BIN 可指定绝对路径）
 *
 * 生成规则（PRD 12.5）：
 *   草稿预览：public/audio/{type}_{audioId}_{accent}_v{version}.wav（draft 状态即可播放）
 *   审核发布：加 --approve 时用 ffmpeg 转 m4a，并把该行状态改为 approved
 *   音素（phoneme）同样由 Piper 生成：使用 Piper 的 `[[IPA]]` 音素输入（espeak 音素模式），
 *   避免把字母读成字母名（如 letter_a 传入 [[æ]] → /æ/；双口音共 52 条）。
 *
 * 用法：
 *   node scripts/generate-audio.mjs [--provider=piper|edge] [--accent=en-US|en-GB]
 *     [--only=word_hello,letter_a] [--force] [--approve] [--dry-run]
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const scriptsPath = join(root, 'src/data/curriculum/audio-scripts.json');
const outDir = join(root, 'public', 'audio');
const tmpDir = join(tmpdir(), 'wordsprout-audio-gen');
mkdirSync(outDir, { recursive: true });
mkdirSync(tmpDir, { recursive: true });

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name, fallback = '') => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const provider = opt('provider', 'piper');
const accentFilter = opt('accent', '');
const only = opt('only', '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const force = flag('force');
const approve = flag('approve');
const dryRun = flag('dry-run');

const FFMPEG = process.env.FFMPEG_BIN || 'ffmpeg';
const hasFfmpeg = (() => {
  const r = spawnSync(FFMPEG, ['--version'], { encoding: 'utf8' });
  // 部分 Windows ffmpeg 构建 --version 退出码异常，但会输出版本信息，按输出兜底判断
  return r.status === 0 || `${r.stdout ?? ''}${r.stderr ?? ''}`.includes('ffmpeg version');
})();

const models = {
  'en-US': process.env.PIPER_MODEL_US || '',
  'en-GB': process.env.PIPER_MODEL_GB || '',
};
const edgeVoices = {
  'en-US': process.env.EDGE_VOICE_US || 'en-US-JennyNeural',
  'en-GB': process.env.EDGE_VOICE_GB || 'en-GB-SoniaNeural',
};
const PIPER_BIN = process.env.PIPER_BIN || 'piper';
const EDGE_BIN = process.env.EDGE_TTS_BIN || 'edge-tts';

if (provider === 'piper') {
  const missing = ['en-US', 'en-GB'].filter((a) => !models[a] && (!accentFilter || accentFilter === a));
  if (missing.length > 0 && !dryRun) {
    console.error(
      `[audio] piper 缺少模型路径：${missing.map((a) => `PIPER_MODEL_${a === 'en-US' ? 'US' : 'GB'}`).join(' / ')}。\n` +
        '  示例（PowerShell）：$env:PIPER_MODEL_US="C:\\voices\\en_US-amy-medium.onnx"; $env:PIPER_MODEL_GB="C:\\voices\\en_GB-alan-medium.onnx"\n' +
        '  也可改用在线 edge：node scripts/generate-audio.mjs --provider=edge',
    );
    process.exit(1);
  }
}
if (provider !== 'piper' && provider !== 'edge') {
  console.error(`[audio] 不支持的 provider：${provider}（可选 piper / edge）`);
  process.exit(1);
}

const data = JSON.parse(readFileSync(scriptsPath, 'utf8'));
let generated = 0;
let skipped = 0;
let failed = 0;
let changed = false;

const runProcess = (cmd, args, input) =>
  new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: [input == null ? 'ignore' : 'pipe', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr?.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    child.on('error', (err) => reject(new Error(`无法启动 ${cmd}：${err.message}`)));
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr.trim().slice(0, 200) || `${cmd} 退出异常 (${code})`));
    });
    if (input != null) {
      child.stdin?.write(input);
      child.stdin?.end();
    }
  });

const runTts = async (row, rawPath) => {
  if (provider === 'piper') {
    const model = models[row.accent];
    if (!model) throw new Error(`缺少 ${row.accent} 的 Piper 模型路径`);
    // 音素行：用 [[IPA]] 音素输入，避免 TTS 把字母读成字母名
    const isPhoneme = row.type === 'phoneme';
    const ipa = String(row.ipa ?? '').replace(/\//g, '').trim();
    const input = isPhoneme ? `[[${ipa}]]` : row.text;
    const extra = isPhoneme ? ['--length-scale', '1.15'] : [];
    await runProcess(PIPER_BIN, ['--model', model, '--output_file', rawPath, ...extra], input);
    return basename(model).replace(/\.onnx$/i, '');
  }
  if (row.type === 'phoneme') {
    throw new Error('edge provider 不支持音素输入，请使用 --provider=piper');
  }
  // edge-tts 输出 mp3 到临时目录，再转 wav
  const mp3 = rawPath.replace(/\.wav$/i, '.mp3');
  await runProcess(EDGE_BIN, ['--voice', edgeVoices[row.accent], '--text', row.text, '--write-media', mp3]);
  if (!hasFfmpeg) throw new Error('edge-tts 需要 ffmpeg 转换为 wav，请先安装 ffmpeg');
  await runProcess(FFMPEG, ['-y', '-loglevel', 'error', '-i', mp3, rawPath]);
  rmSync(mp3, { force: true });
  return edgeVoices[row.accent];
};

const pending = [];
for (const row of data.scripts) {
  if (row.status === 'deprecated' || row.status === 'approved') continue;
  if (accentFilter && row.accent !== accentFilter) continue;
  if (only.length > 0 && !only.includes(row.audioId)) continue;
  const baseName = `${row.type}_${row.audioId}_${row.accent}_v${row.version}`;
  const wavPath = join(outDir, `${baseName}.wav`);
  const m4aPath = join(outDir, `${baseName}.m4a`);
  if (dryRun) {
    console.log(`[dry-run] ${row.type} ${row.audioId} ${row.accent} → ${baseName}.${approve ? 'm4a' : 'wav'}`);
    continue;
  }
  if (!force && existsSync(approve ? m4aPath : wavPath)) {
    skipped++;
    continue;
  }
  pending.push(row);
}

const concurrency = Math.max(1, Number(process.env.AUDIO_CONCURRENCY || 4));
let cursor = 0;
const worker = async () => {
  while (cursor < pending.length) {
    const row = pending[cursor++];
    const baseName = `${row.type}_${row.audioId}_${row.accent}_v${row.version}`;
    const wavPath = join(outDir, `${baseName}.wav`);
    const m4aPath = join(outDir, `${baseName}.m4a`);
    try {
      const rawPath = join(tmpDir, `${baseName}.wav`);
      const voice = await runTts(row, rawPath);
      if (approve) {
        if (!hasFfmpeg) throw new Error('--approve 需要 ffmpeg 转为 m4a，请先安装 ffmpeg');
        await runProcess(FFMPEG, ['-y', '-loglevel', 'error', '-i', rawPath, '-c:a', 'aac', '-b:a', '128k', m4aPath]);
        rmSync(rawPath, { force: true });
        rmSync(wavPath, { force: true });
        row.status = 'approved';
        row.provider = provider;
        row.voice = voice;
        changed = true;
      } else {
        // 草稿预览：直接落到 public/audio 的 wav，前端 draft 态即可播放
        writeFileSync(wavPath, readFileSync(rawPath));
        rmSync(rawPath, { force: true });
      }
      generated++;
      console.log(`[ok] ${baseName}.${approve ? 'm4a' : 'wav'}`);
    } catch (e) {
      failed++;
      console.error(`[fail] ${baseName}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
};
await Promise.all(Array.from({ length: Math.min(concurrency, pending.length) }, worker));

if (changed) {
  writeFileSync(scriptsPath, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`[audio] 已更新 audio-scripts.json（approved 行 ${data.scripts.filter((s) => s.status === 'approved').length} 条）`);
}
console.log(`[audio] 完成：生成 ${generated}，跳过 ${skipped}，失败 ${failed}`);
process.exitCode = failed > 0 ? 1 : 0;
