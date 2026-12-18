/**
 * 音效（PRD 9.5.3：正确/完成短促悦耳、答错温和非刺耳；与单词音频互斥、不叠加）
 * WebAudio 振荡器合成，零资源文件；受 AppSettings.sfxEnabled 控制；
 * 单词音频播放期间（audioManager.state === 'playing'）不发声。
 */
import { audioManager } from './AudioManager';

type SfxKind = 'success' | 'gentle' | 'complete';

const NOTES: Record<SfxKind, { freqs: number[]; dur: number; gain: number }> = {
  success: { freqs: [523.25, 659.25], dur: 0.14, gain: 0.12 },
  gentle: { freqs: [392], dur: 0.18, gain: 0.08 },
  complete: { freqs: [523.25, 659.25, 783.99], dur: 0.16, gain: 0.12 },
};

let ctx: AudioContext | null = null;
let enabled = true;

export function setSfxEnabled(v: boolean) {
  enabled = v;
}

/** 单词音频播放中则静默（互斥规则） */
function mutedByWordAudio(): boolean {
  return audioManager.state === 'playing';
}

export function playSfx(kind: SfxKind) {
  if (!enabled || mutedByWordAudio()) return;
  try {
    ctx = ctx ?? new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const spec = NOTES[kind];
    const start = ctx.currentTime + 0.01;
    spec.freqs.forEach((freq, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, start + i * spec.dur);
      gain.gain.linearRampToValueAtTime(spec.gain, start + i * spec.dur + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + i * spec.dur + spec.dur);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(start + i * spec.dur);
      osc.stop(start + i * spec.dur + spec.dur + 0.02);
    });
  } catch {
    /* 音频上下文不可用时静默降级（不阻断学习流程） */
  }
}
