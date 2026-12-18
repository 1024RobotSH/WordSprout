/**
 * 占位音频生成（PRD 12.5：TTS 仅作开发占位、标记 draft，门禁拦截不进发布版）
 *
 * 为 audio-scripts.json 中所有 draft 行生成占位 wav：
 *  Windows SAPI TTS（en-US 优先；无 en-GB 语音时回退），命名符合 12.5：
 *  {类型}_{内容}_{口音}_{版本}.wav —— 源录音可为 wav；正式资产为真人录音 m4a + approved。
 *
 * 实现说明：逐文件以内联 PowerShell 命令调用 SAPI（已验证可靠）；
 * 产物一次性生成后提交仓库，CI 不执行本脚本。
 *
 * 用法：node scripts/generate-placeholder-audio.mjs
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const scriptsJson = JSON.parse(
  readFileSync(join(root, 'src/data/curriculum/audio-scripts.json'), 'utf8'),
);
const outDir = join(root, 'public', 'audio');
mkdirSync(outDir, { recursive: true });

/** 发现可用的 SAPI 语音：优先 en-US / en-GB，否则回退任一 */
function discoverVoices() {
  const probe = [
    'Add-Type -AssemblyName System.Speech',
    '$s=New-Object System.Speech.Synthesis.SpeechSynthesizer',
    '$s.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Culture.Name + "|" + $_.VoiceInfo.Name }',
    '$s.Dispose()',
  ].join(';');
  const r = spawnSync('powershell', ['-NoProfile', '-Command', probe], { encoding: 'utf8' });
  const lines = (r.stdout ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const pick = (prefix) => lines.find((l) => l.startsWith(prefix))?.split('|')[1];
  return { us: pick('en-US'), gb: pick('en-GB'), any: lines[0]?.split('|')[1] };
}

const voices = discoverVoices();
console.log(`voices: en-US=${voices.us ?? '—'} en-GB=${voices.gb ?? '—'}`);

/** PS 单引号字符串转义 */
const psQuote = (s) => String(s).replace(/'/g, "''");

let generated = 0;
let skipped = 0;
for (const row of scriptsJson.scripts) {
  if (row.status !== 'draft') continue;
  const fileName = `${row.type}_${row.audioId}_${row.accent}_v${row.version}.wav`;
  const outPath = join(outDir, fileName);
  if (existsSync(outPath)) {
    skipped++;
    continue;
  }
  const voice = row.accent === 'en-GB' && voices.gb ? voices.gb : voices.us ?? voices.any;
  if (!voice) {
    console.warn(`[skip] 未找到 SAPI 语音: ${fileName}`);
    continue;
  }
  const ps = [
    'Add-Type -AssemblyName System.Speech',
    '$s=New-Object System.Speech.Synthesis.SpeechSynthesizer',
    `$s.SelectVoice('${psQuote(voice)}')`,
    '$s.Rate=-1',
    `$s.SetOutputToWaveFile('${psQuote(outPath)}')`,
    `$s.Speak('${psQuote(row.text)}')`,
    '$s.Dispose()',
  ].join(';');
  const r = spawnSync('powershell', ['-NoProfile', '-Command', ps], { encoding: 'utf8' });
  if (r.status !== 0 || !existsSync(outPath)) {
    console.error(`[fail] ${fileName}: ${(r.stderr ?? '').trim().slice(0, 200)}`);
    process.exitCode = 1;
  } else {
    generated++;
    console.log(`[ok] ${fileName}`);
  }
}

console.log(`done: ${generated} generated, ${skipped} skipped`);
