/**
 * S22 学习设置（UI 稿 13 个设置项，全部真实持久化到 IndexedDB）
 * 口音切换按档案保存（PRD 8.6）；高对比度开关联动 body.hc（9.3.1）。
 */
import { AppBar } from '@/components/AppBar';
import { SegMini, Switch } from '@/components/ui';
import { t } from '@/services/copy';
import { ACCENT_OPTIONS, SOFT_LIMIT_OPTIONS, STUDY_MINUTE_OPTIONS, ZH_ASSIST_OPTIONS } from '@/services/settings';
import { useApp } from '@/services/storage/AppContext';
import type { Accent, ZhAssist } from '@/data/entities';

interface SetRowProps {
  ic: string;
  title: string;
  desc: string;
  control: React.ReactNode;
}

function SetRow({ ic, title, desc, control }: SetRowProps) {
  return (
    <div className="set-row">
      <div className="s-ic">{ic}</div>
      <div>
        <div className="s-t">{title}</div>
        <div className="s-d">{desc}</div>
      </div>
      <div className="grow" />
      {control}
    </div>
  );
}

export function SettingsPage() {
  const { settings, updateSettings } = useApp();
  if (!settings) return <div className="screen" aria-busy="true" />;

  const patch = (p: Partial<typeof settings>) => void updateSettings(p);
  const zhAssist = settings.zhAssist;
  const label = (key: Parameters<typeof t>[0]) => t(key, undefined, zhAssist);

  return (
    <div className="screen">
      <AppBar title={label('copy.parent.entry.settings')} />
      <div className="content">
        <div className="scroll">
          <SetRow
            ic="🔊"
            title={label('copy.settings.accent')}
            desc={label('copy.settings.accentD')}
            control={
              <SegMini<Accent>
                options={ACCENT_OPTIONS.map((o) => ({ value: o.value, label: o.label, disabled: o.disabled }))}
                value={settings.accent}
                onChange={(accent) => patch({ accent })}
              />
            }
          />
          <SetRow
            ic="🎚️"
            title={label('copy.settings.volume')}
            desc={label('copy.settings.volumeD')}
            control={
              <input
                className="range"
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.volume * 100)}
                aria-label={label('copy.settings.volume')}
                onChange={(e) => patch({ volume: Number(e.target.value) / 100 })}
                style={{ width: 250 }}
              />
            }
          />
          <SetRow
            ic="💬"
            title={label('copy.settings.captions')}
            desc={label('copy.settings.captionsD')}
            control={<Switch checked={settings.captionsEnabled} onChange={(v) => patch({ captionsEnabled: v })} ariaLabel={label('copy.settings.captions')} />}
          />
          <SetRow
            ic="🈶"
            title={label('copy.settings.zhAssist')}
            desc={label('copy.settings.zhAssistD')}
            control={
              <SegMini<ZhAssist>
                options={ZH_ASSIST_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey, undefined, zhAssist) }))}
                value={zhAssist}
                onChange={(v) => patch({ zhAssist: v })}
              />
            }
          />
          <SetRow
            ic="✨"
            title={label('copy.settings.motion')}
            desc={label('copy.settings.motionD')}
            control={<Switch checked={settings.animationsEnabled} onChange={(v) => patch({ animationsEnabled: v })} ariaLabel={label('copy.settings.motion')} />}
          />
          <SetRow
            ic="🔉"
            title={label('copy.settings.sfx')}
            desc={label('copy.settings.sfxD')}
            control={<Switch checked={settings.sfxEnabled} onChange={(v) => patch({ sfxEnabled: v })} ariaLabel={label('copy.settings.sfx')} />}
          />
          <SetRow
            ic="🏅"
            title={label('copy.settings.rewardAnim')}
            desc={label('copy.settings.rewardAnimD')}
            control={<Switch checked={settings.rewardAnimations} onChange={(v) => patch({ rewardAnimations: v })} ariaLabel={label('copy.settings.rewardAnim')} />}
          />
          <SetRow
            ic="🔳"
            title={label('copy.settings.contrast')}
            desc={label('copy.settings.contrastD')}
            control={<Switch checked={settings.highContrast} onChange={(v) => patch({ highContrast: v })} ariaLabel={label('copy.settings.contrast')} />}
          />
          <SetRow
            ic="⏳"
            title={label('copy.settings.responseTime')}
            desc={label('copy.settings.responseTimeD')}
            control={<Switch checked={settings.longerResponseTime} onChange={(v) => patch({ longerResponseTime: v })} ariaLabel={label('copy.settings.responseTime')} />}
          />
          <SetRow
            ic="🏷️"
            title={label('copy.settings.labelOnRetry')}
            desc={label('copy.settings.labelOnRetryD')}
            control={<Switch checked={settings.labelOnRetry} onChange={(v) => patch({ labelOnRetry: v })} ariaLabel={label('copy.settings.labelOnRetry')} />}
          />
          <SetRow
            ic="🔔"
            title={label('copy.settings.reminder')}
            desc={label('copy.settings.reminderD')}
            control={<Switch checked={settings.dailyReminderEnabled} onChange={(v) => patch({ dailyReminderEnabled: v })} ariaLabel={label('copy.settings.reminder')} />}
          />
          <SetRow
            ic="⏱️"
            title={label('copy.settings.studyMinutes')}
            desc={label('copy.settings.studyMinutesD')}
            control={
              <SegMini<number>
                options={STUDY_MINUTE_OPTIONS.map((m) => ({ value: m, label: `${m} ${label('copy.common.minutesUnit')}` }))}
                value={settings.studyReminderMinutes}
                onChange={(v) => patch({ studyReminderMinutes: v })}
              />
            }
          />
          <SetRow
            ic="🛟"
            title={label('copy.settings.softLimit')}
            desc={label('copy.settings.softLimitD')}
            control={
              <SegMini<number>
                options={SOFT_LIMIT_OPTIONS.map((m) => ({ value: m, label: `${m} ${label('copy.common.minutesUnit')}` }))}
                value={settings.dailySoftLimitMinutes}
                onChange={(v) => patch({ dailySoftLimitMinutes: v })}
              />
            }
          />
        </div>
      </div>
    </div>
  );
}
