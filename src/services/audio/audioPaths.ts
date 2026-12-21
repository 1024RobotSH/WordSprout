/**
 * 音频资源路径解析（PRD 10.5 / 12.5）
 * 课程数据只引用口音无关的音频 ID（如 word_hello），运行时按当前档案 accent 解析为
 * {类型}_{内容}_{口音}_{版本}.{扩展名}：
 *  - draft/pending 占位音频为 wav（TTS 开发占位，见 12.5：源录音可为 wav）
 *  - approved 正式资产为 m4a（分发格式）
 * 同一档案、同一课程内不混用口音；切换口音后新触发的播放按新口音解析（8.6）。
 */
import audioScriptsJson from '@/data/curriculum/audio-scripts.json';
import type { Accent } from '@/data/entities';

interface AudioScriptRow {
  audioId: string;
  type: 'phoneme' | 'word' | 'sentence' | 'instruction' | 'story';
  text: string;
  ipa?: string;
  accent: Accent;
  status: 'draft' | 'pending' | 'approved' | 'deprecated';
  version: number;
}

const SCRIPTS: AudioScriptRow[] = (audioScriptsJson as unknown as { scripts: AudioScriptRow[] }).scripts;

/** 按 (audioId, accent) 找到脚本行（deprecated 不可用） */
export function findAudioScript(audioId: string, accent: Accent): AudioScriptRow | undefined {
  return SCRIPTS.find((s) => s.audioId === audioId && s.accent === accent && s.status !== 'deprecated');
}

/** 解析可播放的 URL（相对 base）；脚本缺失时返回 null（调用方给出可见错误态） */
export function resolveAudioSrc(audioId: string, accent: Accent): string | null {
  const row = findAudioScript(audioId, accent);
  if (!row) return null;
  const ext = row.status === 'approved' ? 'm4a' : 'wav';
  return `${import.meta.env.BASE_URL}audio/${row.type}_${audioId}_${accent}_v${row.version}.${ext}`;
}

/** 全部可用音频 ID（离线资源管理 S24 用：双口音成对下载，PRD 11.1 不按口音拆分） */
export function allAudioIds(): string[] {
  return [...new Set(SCRIPTS.filter((s) => s.status !== 'deprecated').map((s) => s.audioId))];
}

/** 已审核音频条数（离线资源统计用） */
export function approvedAudioCount(): number {
  return SCRIPTS.filter((s) => s.status === 'approved').length;
}

/** 解析某 ID 的全部（双口音）URL 列表 */
export function resolveAudioUrls(audioId: string): string[] {
  return (['en-US', 'en-GB'] as Accent[])
    .map((a) => resolveAudioSrc(audioId, a))
    .filter((u): u is string => u !== null);
}
