/**
 * 音频管理器（PRD 10.5 / 10.6 —— 单例状态机）
 *
 * 状态机：idle → loading → playing ⇄ paused；异常 → blocked（自动播放被拦截）/ error（加载失败）
 * 规则：
 * - 任何时刻只允许一个活动实例：播放新音频前先 pause() 并将 currentTime 归零、释放上一个实例
 * - 首次播放必须由用户手势触发（iPad Safari 自动播放限制）：play() 在点击回调中同步调用，
 *   捕获 Promise 拒绝 → blocked 并给出可见提示，不静默失败
 * - 切后台（visibilitychange→hidden）暂停；返回前台保持暂停、不自动续播
 * - 音量/倍速（慢速 0.75×）由设置驱动
 *
 * 可测试性：音频元素接口由外部注入（PRD 13.3：状态迁移须单元测试）。
 */
import type { Accent } from '@/data/entities';
import { resolveAudioSrc } from './audioPaths';

export type AudioState = 'idle' | 'loading' | 'playing' | 'paused' | 'blocked' | 'error';

/** HTMLAudioElement 最小接口（真实环境传 HTMLAudioElement，测试传 fake） */
export interface AudioElementLike {
  src: string;
  volume: number;
  playbackRate: number;
  play(): Promise<void>;
  pause(): void;
  load(): void;
  onended: ((ev: Event) => void) | null;
  onerror: ((ev: Event) => void) | null;
  readonly paused: boolean;
  currentTime: number;
  duration: number;
}

export const SLOW_RATE = 0.75;
export const NORMAL_RATE = 1;

type Listener = (state: AudioState) => void;

export class AudioManager {
  private el: AudioElementLike | null = null;
  private currentRef: string | null = null;
  private currentAccent: Accent | null = null;
  private stateValue: AudioState = 'idle';
  private listeners = new Set<Listener>();
  private volumeValue = 0.8;
  private rateValue: number = NORMAL_RATE;
  /** 后台中断标记：visibilitychange→hidden 时暂停并置位，返回前台保持暂停 */
  private interrupted = false;

  constructor(private readonly createElement: () => AudioElementLike = () => new Audio()) {}

  get state(): AudioState {
    return this.stateValue;
  }

  get ref(): string | null {
    return this.currentRef;
  }

  get wasInterrupted(): boolean {
    return this.interrupted;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private setState(state: AudioState) {
    this.stateValue = state;
    for (const l of this.listeners) l(state);
  }

  setVolume(v: number) {
    this.volumeValue = Math.min(1, Math.max(0, v));
    if (this.el) this.el.volume = this.volumeValue;
  }

  /** 慢速播放（UI 稿 S05：🐢 0.75×） */
  setSlowRate(on: boolean) {
    this.rateValue = on ? SLOW_RATE : NORMAL_RATE;
    if (this.el) this.el.playbackRate = this.rateValue;
  }

  get isSlow(): boolean {
    return this.rateValue === SLOW_RATE;
  }

  private releaseElement() {
    if (this.el) {
      this.el.onended = null;
      this.el.onerror = null;
      try {
        this.el.pause();
      } catch {
        /* 释放时忽略 */
      }
      this.el = null;
    }
  }

  /**
   * 播放（点击手势回调中同步调用）：
   * 若在播同一引用 → 重播（从头）；否则切换：停止旧实例并归零。
   */
  async play(audioRef: string, accent: Accent): Promise<void> {
    const src = resolveAudioSrc(audioRef, accent);
    if (!src) {
      this.setState('error');
      return;
    }

    if (this.currentRef === audioRef && this.currentAccent === accent && this.el) {
      this.el.currentTime = 0;
      await this.startPlayback(this.el);
      return;
    }

    // 单实例：停止并释放上一条
    this.releaseElement();
    this.currentRef = audioRef;
    this.currentAccent = accent;

    const el = this.createElement();
    el.src = src;
    el.volume = this.volumeValue;
    el.playbackRate = this.rateValue;
    el.onended = () => this.setState('idle');
    el.onerror = () => this.setState('error');
    this.el = el;
    this.setState('loading');
    await this.startPlayback(el);
  }

  private async startPlayback(el: AudioElementLike): Promise<void> {
    try {
      await el.play();
      this.setState('playing');
    } catch {
      // Safari 自动播放拦截：给出可见提示（调用方展示 blocked UI），不静默失败
      this.setState('blocked');
    }
  }

  pause(): void {
    if (this.el && !this.el.paused) {
      this.el.pause();
      this.setState('paused');
    }
  }

  /** 继续播放（保持位置） */
  async resume(): Promise<void> {
    if (this.el && this.el.paused && this.currentRef && this.currentAccent) {
      this.setState('loading');
      await this.startPlayback(this.el);
    }
  }

  /** 重播（从头） */
  async replay(): Promise<void> {
    if (this.currentRef && this.currentAccent) {
      if (this.el) {
        this.el.currentTime = 0;
        await this.startPlayback(this.el);
      } else {
        await this.play(this.currentRef, this.currentAccent);
      }
    }
  }

  /** 重试加载（error 态） */
  async retry(): Promise<void> {
    const ref = this.currentRef;
    const accent = this.currentAccent;
    if (ref && accent) {
      this.currentRef = null;
      await this.play(ref, accent);
    }
  }

  /** 停止并完全释放（离开课程 / 切换口音时调用：立即停止且不自动续播，8.6） */
  stop(): void {
    this.releaseElement();
    this.currentRef = null;
    this.currentAccent = null;
    this.interrupted = false;
    this.setState('idle');
  }

  /** 页面进入后台：暂停并标记中断（返回前台保持暂停，不自动续播，10.6） */
  onBackground(): void {
    if (this.el && !this.el.paused) {
      this.el.pause();
      this.interrupted = true;
      this.setState('paused');
    }
  }

  /** 返回前台：保持暂停；清除中断标记（由调用方决定是否展示 S26 恢复提示） */
  onForeground(): boolean {
    const was = this.interrupted;
    this.interrupted = false;
    return was;
  }
}

/** 全局单例 */
export const audioManager = new AudioManager();
