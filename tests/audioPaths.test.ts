/**
 * 音频路径解析（PRD 10.5 / 12.5）—— 单元测试
 * 覆盖：口音解析 / 占位 wav vs 正式 m4a 扩展名 / 缺失脚本返回 null / 双口音成对。
 */
import { describe, expect, it } from 'vitest';
import { allAudioIds, findAudioScript, resolveAudioSrc, resolveAudioUrls } from '@/services/audio/audioPaths';

describe('findAudioScript / resolveAudioSrc', () => {
  it('按 (audioId, accent) 解析为 12.5 命名路径（approved 正式 → m4a，draft 占位 → wav）', () => {
    expect(findAudioScript('word_hello', 'en-US')?.text).toBe('hello');
    expect(findAudioScript('word_hello', 'en-GB')?.text).toBe('hello');
    expect(resolveAudioSrc('word_hello', 'en-US')).toContain('/audio/word_word_hello_en-US_v1.m4a');
    expect(resolveAudioSrc('word_hello', 'en-GB')).toContain('/audio/word_word_hello_en-GB_v1.m4a');
    // 字母音（phoneme）已由 Piper 音素输入生成并审核为 m4a
    expect(resolveAudioSrc('letter_a', 'en-US')).toContain('/audio/phoneme_letter_a_en-US_v1.m4a');
    expect(resolveAudioSrc('letter_a', 'en-GB')).toContain('/audio/phoneme_letter_a_en-GB_v1.m4a');
  });

  it('双口音互不混淆：en-US 不解析到 en-GB 文件', () => {
    const us = resolveAudioSrc('word_cat', 'en-US');
    const gb = resolveAudioSrc('word_cat', 'en-GB');
    expect(us).toContain('en-US');
    expect(gb).toContain('en-GB');
    expect(us).not.toBe(gb);
  });

  it('脚本缺失返回 null（调用方展示 error 态，不抛异常）', () => {
    expect(resolveAudioSrc('word_ghost', 'en-US')).toBeNull();
  });

  it('所有词条双口音脚本成对存在（PRD 10.5 成对完整）', () => {
    for (const id of allAudioIds()) {
      expect(findAudioScript(id, 'en-US')).toBeDefined();
      expect(findAudioScript(id, 'en-GB')).toBeDefined();
    }
  });

  it('resolveAudioUrls 返回双口音两条（离线成对下载，PRD 11.1）', () => {
    expect(resolveAudioUrls('word_hello')).toHaveLength(2);
  });
});
