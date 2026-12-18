/**
 * 设置默认值与夹紧（PRD 10.4.1 AppSettings）—— 纯函数单元测试
 */
import { describe, expect, it } from 'vitest';
import { clampSettings, DEFAULT_SETTINGS, mergeSettings } from '@/services/settings';
import type { AppSettings } from '@/data/entities';

const row = (overrides: Partial<AppSettings> = {}): AppSettings => ({
  id: 'settings_p1',
  profileId: 'p1',
  ...DEFAULT_SETTINGS,
  updatedAt: '2026-12-17T00:00:00+08:00',
  ...overrides,
});

describe('clampSettings', () => {
  it('默认值完整（美式口音、音量 0.8、时长 10/15、初始中文辅助）', () => {
    expect(DEFAULT_SETTINGS.accent).toBe('en-US');
    expect(DEFAULT_SETTINGS.volume).toBe(0.8);
    expect(DEFAULT_SETTINGS.studyReminderMinutes).toBe(10);
    expect(DEFAULT_SETTINGS.dailySoftLimitMinutes).toBe(15);
    expect(DEFAULT_SETTINGS.zhAssist).toBe('initial');
  });

  it('越界音量回落到 [0,1]', () => {
    expect(clampSettings({ volume: 2 } as Partial<AppSettings>).volume).toBe(1);
    expect(clampSettings({ volume: -0.5 } as Partial<AppSettings>).volume).toBe(0);
  });

  it('非法口音回落 en-US', () => {
    expect(clampSettings({ accent: 'fr-FR' as AppSettings['accent'] }).accent).toBe('en-US');
  });

  it('en-GB 在首发口径下回落 en-US（决策 2026-12-18：首发仅 en-US，旧档案自动迁移）', () => {
    expect(clampSettings({ accent: 'en-GB' }).accent).toBe('en-US');
  });

  it('非法 zhAssist 回落 initial', () => {
    expect(clampSettings({ zhAssist: 'sometimes' as AppSettings['zhAssist'] }).zhAssist).toBe('initial');
  });

  it('单日软上限夹紧到 10–30', () => {
    expect(clampSettings({ dailySoftLimitMinutes: 5 }).dailySoftLimitMinutes).toBe(10);
    expect(clampSettings({ dailySoftLimitMinutes: 99 }).dailySoftLimitMinutes).toBe(30);
  });

  it('非法布尔字段回落默认值', () => {
    const result = clampSettings({ sfxEnabled: 'yes' as unknown as boolean });
    expect(result.sfxEnabled).toBe(true);
  });

  it('合法补丁正常生效', () => {
    const result = clampSettings({ accent: 'en-US', volume: 0.5, highContrast: true });
    expect(result.accent).toBe('en-US');
    expect(result.volume).toBe(0.5);
    expect(result.highContrast).toBe(true);
  });
});

describe('mergeSettings（PRD 11.2.1：设置类字段以本机为准）', () => {
  it('备份中的设置被忽略，本机设置保留', () => {
    const local = row({ accent: 'en-US', volume: 0.9 });
    const backup = row({ accent: 'en-GB', volume: 0.3 });
    expect(mergeSettings(local, backup)).toBe(local);
  });
});
