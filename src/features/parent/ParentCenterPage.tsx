/**
 * S18 家长中心（10 个功能入口 + 重置学习进度）
 * - 功能入口：能力报告（S19/S20）、口语观察（S40）、多档案（S41）、
 *   新手引导（S42，首次自动弹出）、帮助（S44）、备份恢复（S23/S43）、学习设置（S22）、离线资源（S24）
 * - 自定义词（S50）、手动开放（S51）
 * - 重置学习进度：危险操作二次确认（S49 样式），确认后清空当前档案学习数据
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Chip, Modal } from '@/components/ui';
import { t, type CopyKey } from '@/services/copy';
import { useApp } from '@/services/storage/AppContext';
import { useToast } from '@/components/Toast';
import { db } from '@/services/storage/db';
import { localDayKey } from '@/services/progress/rewards';
import { GuidePage } from './GuidePage';

interface EntryDef {
  ic: string;
  nameKey: CopyKey;
  descKey: CopyKey;
  color: 'blue' | 'green' | 'orange';
  /** 已实现的入口 path；未实现则 toast 提示 */
  path?: string;
}

const ENTRIES: EntryDef[] = [
  { ic: '📊', nameKey: 'copy.parent.entry.report', descKey: 'copy.parent.entry.reportD', color: 'blue', path: '/parent/report' },
  { ic: '🔎', nameKey: 'copy.parent.entry.evidence', descKey: 'copy.parent.entry.evidenceD', color: 'green', path: '/parent/report' },
  { ic: '🗣️', nameKey: 'copy.parent.entry.speaking', descKey: 'copy.parent.entry.speakingD', color: 'orange', path: '/parent/speaking' },
  { ic: '📚', nameKey: 'copy.parent.entry.customWords', descKey: 'copy.parent.entry.customWordsD', color: 'green', path: '/parent/custom-words' },
  { ic: '🔓', nameKey: 'copy.parent.entry.unlock', descKey: 'copy.parent.entry.unlockD', color: 'orange', path: '/parent/unlock' },
  { ic: '⚙️', nameKey: 'copy.parent.entry.settings', descKey: 'copy.parent.entry.settingsD', color: 'blue', path: '/parent/settings' },
  { ic: '💾', nameKey: 'copy.parent.entry.backup', descKey: 'copy.parent.entry.backupD', color: 'orange', path: '/parent/backup' },
  { ic: '📦', nameKey: 'copy.parent.entry.offline', descKey: 'copy.parent.entry.offlineD', color: 'green', path: '/parent/offline' },
  { ic: '🗂️', nameKey: 'copy.parent.entry.profiles', descKey: 'copy.parent.entry.profilesD', color: 'blue', path: '/parent/profiles' },
  { ic: '💡', nameKey: 'copy.parent.entry.guide', descKey: 'copy.parent.entry.guideD', color: 'orange', path: '/parent/guide' },
  { ic: '❓', nameKey: 'copy.parent.entry.help', descKey: 'copy.parent.entry.helpD', color: 'green', path: '/parent/help' },
];

const APP_VERSION = '0.1.0';

export function ParentCenterPage() {
  const navigate = useNavigate();
  const { show } = useToast();
  const { profile, settings, resetProfileData } = useApp();
  const [confirmReset, setConfirmReset] = useState(false);
  const [weekDays, setWeekDays] = useState(0);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    void (async () => {
      const weekAgo = Date.now() - 7 * 86400_000;
      const sessions = await db.sessions
        .where('profileId')
        .equals(profile.id)
        .and((s) => Date.parse(s.startedAt) >= weekAgo)
        .toArray();
      if (!cancelled) {
        setWeekDays(new Set(sessions.map((s) => localDayKey(new Date(s.startedAt)))).size);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profile]);

  const onEntry = (entry: EntryDef) => {
    if (entry.path) navigate(entry.path);
    else show(t('copy.common.comingSoon', { name: t(entry.nameKey, undefined, settings?.zhAssist) }, settings?.zhAssist));
  };

  const doReset = async () => {
    await resetProfileData();
    setConfirmReset(false);
    show(t('copy.modal.resetDone', undefined, settings?.zhAssist));
  };

  // 新手引导：首次进入家长中心自动弹出（8.6.2；完成后自动回到中心）
  if (settings && !settings.onboardingDone) {
    return <GuidePage onDone={() => undefined} />;
  }

  return (
    <div className="screen">
      <div className="p-head safe-top">
        <button className="audio-mini" onClick={() => navigate('/home')} aria-label="返回">
          ‹
        </button>
        <h2>{t('copy.parent.title', undefined, settings?.zhAssist)}</h2>
        <div className="grow" />
        <Chip>
          {profile?.nickname ?? ''} · {profile?.avatar ?? ''}
        </Chip>
        <Chip color="blue">{t('copy.parent.version', { v: APP_VERSION }, settings?.zhAssist)}</Chip>
      </div>

      <div className="content">
        <div className="scroll">
          <div className="parent-sum">
            <div className="ps-hi">
              {weekDays > 0
                ? t('copy.parent.summary', { days: weekDays, min: 0 }, settings?.zhAssist)
                : t('copy.parent.summaryEmpty', undefined, settings?.zhAssist)}
            </div>
            <div className="ps-note">{t('copy.parent.note', undefined, settings?.zhAssist)}</div>
          </div>

          <div className="parent-grid">
            {ENTRIES.map((entry) => (
              <button
                key={entry.nameKey}
                className={`parent-card ${entry.color} ${entry.path ? '' : 'coming'}`}
                onClick={() => onEntry(entry)}
              >
                <div className="pc-ic">{entry.ic}</div>
                <div style={{ textAlign: 'left' }}>
                  <div className="pc-t">{t(entry.nameKey, undefined, settings?.zhAssist)}</div>
                  <div className="pc-d">{t(entry.descKey, undefined, settings?.zhAssist)}</div>
                </div>
              </button>
            ))}
          </div>

          <button
            className="card"
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              marginTop: 16,
              border: '2px dashed #EBC1B6',
              background: '#FFF9F6',
              boxShadow: 'none',
              textAlign: 'left',
            }}
            onClick={() => setConfirmReset(true)}
          >
            <div style={{ fontSize: 34 }}>🧹</div>
            <div>
              <div style={{ fontSize: 21, fontWeight: 800, color: 'var(--danger)' }}>
                {t('copy.parent.reset', undefined, settings?.zhAssist)}
              </div>
              <div style={{ fontSize: 18, color: 'var(--ink-500)', fontWeight: 600, marginTop: 4 }}>
                {t('copy.parent.resetD', undefined, settings?.zhAssist)}
              </div>
            </div>
          </button>
        </div>
      </div>

      {confirmReset && (
        <Modal danger onClose={() => setConfirmReset(false)} ariaLabel="重置学习进度确认">
          <div className="m-em" style={{ marginBottom: -4 }}>⚠️</div>
          <h3 style={{ fontSize: 28 }}>{t('copy.modal.resetTitle', undefined, settings?.zhAssist)}</h3>
          <p style={{ marginBottom: 14 }}>{t('copy.modal.resetSub', undefined, settings?.zhAssist)}</p>
          <div
            style={{
              background: 'var(--gentle-error-bg)',
              borderRadius: 18,
              padding: '14px 18px',
              fontSize: 18,
              fontWeight: 600,
              color: 'var(--ink-900)',
              lineHeight: 1.6,
              marginBottom: 12,
              textAlign: 'left',
            }}
          >
            {t('copy.modal.resetBody', undefined, settings?.zhAssist)}
          </div>
          <p style={{ fontSize: 18 }}>{t('copy.modal.resetTip', undefined, settings?.zhAssist)}</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>
              {t('copy.modal.cancel', undefined, settings?.zhAssist)}
            </Button>
            <Button variant="danger" size="sm" onClick={() => void doReset()}>
              {t('copy.modal.confirm', undefined, settings?.zhAssist)}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
