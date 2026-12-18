/**
 * 音频管理器状态机（PRD 10.5 / 13.3：状态迁移须单元测试）
 * 覆盖：单实例切换停止归零 / blocked（自动播放拦截）/ error / 后台暂停不续播 / 音量与慢速。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { AudioManager, type AudioElementLike } from '@/services/audio/AudioManager';

class FakeAudio implements AudioElementLike {
  src = '';
  volume = 1;
  playbackRate = 1;
  paused = true;
  currentTime = 0;
  duration = 10;
  playCalls = 0;
  pauseCalls = 0;
  rejectPlay = false;
  onended: (() => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;

  play(): Promise<void> {
    this.playCalls++;
    if (this.rejectPlay) return Promise.reject(new Error('NotAllowedError'));
    this.paused = false;
    return Promise.resolve();
  }
  pause(): void {
    this.pauseCalls++;
    this.paused = true;
  }
  load(): void {
    /* fake */
  }
}

const fake = () => new FakeAudio();

describe('AudioManager 状态机', () => {
  let mgr: AudioManager;
  let instances: FakeAudio[];

  beforeEach(() => {
    instances = [];
    mgr = new AudioManager(() => {
      const el = fake();
      instances.push(el);
      return el;
    });
  });

  it('播放：loading → playing，元素 src/音量/倍速已设置', async () => {
    await mgr.play('word_hello', 'en-US');
    expect(mgr.state).toBe('playing');
    expect(instances[0].src).toContain('word_word_hello_en-US_v1.wav');
    expect(instances[0].volume).toBe(0.8);
    expect(instances[0].playbackRate).toBe(1);
  });

  it('自动播放拦截：play() 拒绝 → blocked，不静默失败', async () => {
    instances = [];
    const rejecting = new AudioManager(() => {
      const el = fake();
      el.rejectPlay = true;
      instances.push(el);
      return el;
    });
    await rejecting.play('word_hello', 'en-US');
    expect(rejecting.state).toBe('blocked');
  });

  it('加载失败：onerror → error，retry 重新加载', async () => {
    await mgr.play('word_hello', 'en-US');
    instances[0].onerror?.(new Error('load fail'));
    expect(mgr.state).toBe('error');
    await mgr.retry();
    expect(instances.length).toBe(2);
    expect(mgr.state).toBe('playing');
  });

  it('单实例：切换音频停止并释放旧元素，新元素从头播放', async () => {
    await mgr.play('word_hello', 'en-US');
    const first = instances[0];
    first.currentTime = 3;
    await mgr.play('word_bye', 'en-US');
    expect(instances.length).toBe(2);
    expect(first.pauseCalls).toBeGreaterThanOrEqual(1);
    expect(instances[1].src).toContain('word_word_bye_en-US_v1.wav');
    expect(instances[1].currentTime).toBe(0);
  });

  it('同一音频再次点击 → 重播（currentTime 归零）', async () => {
    await mgr.play('word_hello', 'en-US');
    instances[0].currentTime = 5;
    await mgr.play('word_hello', 'en-US');
    expect(instances.length).toBe(1);
    expect(instances[0].currentTime).toBe(0);
  });

  it('暂停/继续：保持位置；重播从头', async () => {
    await mgr.play('word_hello', 'en-US');
    instances[0].currentTime = 4;
    mgr.pause();
    expect(mgr.state).toBe('paused');
    expect(instances[0].paused).toBe(true);
    await mgr.resume();
    expect(mgr.state).toBe('playing');
    expect(instances[0].currentTime).toBe(4);
    await mgr.replay();
    expect(instances[0].currentTime).toBe(0);
  });

  it('自然播放结束 → idle', async () => {
    await mgr.play('word_hello', 'en-US');
    instances[0].onended?.();
    expect(mgr.state).toBe('idle');
  });

  it('stop：完全释放，回到 idle，引用清空', async () => {
    await mgr.play('word_hello', 'en-US');
    mgr.stop();
    expect(mgr.state).toBe('idle');
    expect(mgr.ref).toBeNull();
  });

  it('切后台：播放中 → 暂停 + 中断标记；返回前台保持暂停且返回中断标记', async () => {
    await mgr.play('word_hello', 'en-US');
    mgr.onBackground();
    expect(instances[0].paused).toBe(true);
    expect(mgr.state).toBe('paused');
    expect(mgr.wasInterrupted).toBe(true);
    expect(mgr.onForeground()).toBe(true);
    expect(mgr.state).toBe('paused'); // 不自动续播（PRD 10.6）
    expect(mgr.wasInterrupted).toBe(false);
    expect(mgr.onForeground()).toBe(false);
  });

  it('音量与慢速设置应用到当前元素', async () => {
    await mgr.play('word_hello', 'en-US');
    mgr.setVolume(0.5);
    expect(instances[0].volume).toBe(0.5);
    mgr.setSlowRate(true);
    expect(instances[0].playbackRate).toBe(0.75);
    expect(mgr.isSlow).toBe(true);
    mgr.setSlowRate(false);
    expect(mgr.isSlow).toBe(false);
  });

  it('未知音频 ID → error 态（不抛异常）', async () => {
    await mgr.play('word_ghost', 'en-US');
    expect(mgr.state).toBe('error');
    expect(instances.length).toBe(0);
  });

  it('状态订阅：每次迁移通知监听者', async () => {
    const states: string[] = [];
    const unsub = mgr.subscribe((s) => states.push(s));
    await mgr.play('word_hello', 'en-US');
    mgr.pause();
    unsub();
    await mgr.resume();
    expect(states).toEqual(['loading', 'playing', 'paused']);
  });
});
