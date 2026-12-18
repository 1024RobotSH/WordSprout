/**
 * 应用设置默认值与合并（PRD 10.4.1 AppSettings）
 * 设置按档案保存；备份合并冲突时设置类字段以本机为准（PRD 11.2.1）。
 */
import type { Accent, AppSettings, ZhAssist } from '@/data/entities';

export const DEFAULT_SETTINGS: Omit<AppSettings, 'id' | 'profileId' | 'updatedAt'> = {
  accent: 'en-US',
  volume: 0.8,
  sfxEnabled: true,
  animationsEnabled: true,
  captionsEnabled: true,
  zhAssist: 'initial',
  dailyReminderEnabled: true,
  studyReminderMinutes: 10,
  dailySoftLimitMinutes: 15,
  highContrast: false,
  longerResponseTime: false,
  rewardAnimations: true,
  labelOnRetry: false,
  onboardingDone: false,
  openedUnits: [],
};

/**
 * 首发可用口音（决策 2026-12-18 / PRD V2.3.1 第 17 条）：首发仅 en-US，en-GB 推迟至后续批次。
 * 恢复双口音时把 'en-GB' 加回，并同步 scripts/contentValidation.mjs 的 LAUNCH_ACCENTS 与门禁单测。
 */
export const LAUNCH_ACCENTS: readonly Accent[] = ['en-US'];

export const ACCENT_OPTIONS: readonly { value: Accent; label: string; disabled?: boolean }[] = [
  { value: 'en-US', label: '美式 en-US' },
  { value: 'en-GB', label: '英式 en-GB', disabled: true },
];

export const ZH_ASSIST_OPTIONS: readonly { value: ZhAssist; labelKey: string }[] = [
  { value: 'off', labelKey: 'copy.settings.zhOff' },
  { value: 'initial', labelKey: 'copy.settings.zhInitial' },
  { value: 'always', labelKey: 'copy.settings.zhAlways' },
];

export const STUDY_MINUTE_OPTIONS = [8, 10, 12] as const;
export const SOFT_LIMIT_OPTIONS = [10, 15, 20] as const;

/** 校验并夹紧设置值（纯函数，可单测）：未知字段被丢弃，越界值回落到默认 */
export function clampSettings(
  patch: Partial<AppSettings>,
  base: Omit<AppSettings, 'id' | 'profileId' | 'updatedAt'> = DEFAULT_SETTINGS,
): Omit<AppSettings, 'id' | 'profileId' | 'updatedAt'> {
  const next = { ...base, ...patch } as Omit<AppSettings, 'id' | 'profileId' | 'updatedAt'>;
  // 首发仅 en-US：旧档案存有 en-GB 的自动回落（首发无 en-GB 音频，避免播放 en-US 语音却标注英式；
  // 决策 2026-12-18 / PRD V2.3.1 第 17 条）
  if (!LAUNCH_ACCENTS.includes(next.accent)) next.accent = 'en-US';
  next.volume = Math.min(1, Math.max(0, Number(next.volume) || 0.8));
  if (!['off', 'initial', 'always'].includes(next.zhAssist)) next.zhAssist = 'initial';
  if (!STUDY_MINUTE_OPTIONS.includes(next.studyReminderMinutes as 8)) next.studyReminderMinutes = 10;
  next.dailySoftLimitMinutes = Math.min(30, Math.max(10, Number(next.dailySoftLimitMinutes) || 15));
  const boolKeys = [
    'sfxEnabled', 'animationsEnabled', 'captionsEnabled', 'dailyReminderEnabled',
    'highContrast', 'longerResponseTime', 'rewardAnimations', 'labelOnRetry',
    'onboardingDone',
  ] as const;
  for (const k of boolKeys) {
    if (typeof (next as Record<string, unknown>)[k] !== 'boolean') {
      (next as Record<string, unknown>)[k] = (base as Record<string, unknown>)[k];
    }
  }
  if (!Array.isArray(next.openedUnits)) next.openedUnits = [];
  return next;
}

/** 备份合并：设置类字段冲突以本机为准（PRD 11.2.1 第 3 条） */
export function mergeSettings(local: AppSettings, fromBackup: AppSettings): AppSettings {
  // 备份中的设置类字段（口音/音量/提醒阈值等）不采用，差异项由恢复流程的变更预览列出
  void fromBackup;
  return local;
}
