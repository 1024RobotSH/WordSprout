/**
 * S24 离线资源管理（PRD 10.9 / A43）
 * - PWA 更新提示：新版本进入 waiting → “发现新版本，休息时更新”，确认后 skipWaiting + 刷新
 * - 资源统计：课程数据 / 音频（双口音成对）/ 词图（生产状态）+ 已用空间估算
 * - 下载全部音频：遍历双口音 URL 预取（Service Worker cache-first 自动缓存，PRD 11.1 成对下载）
 * - 清理未使用缓存 / 清理全部离线资源（保留进度，需二次确认）
 */
import { useEffect, useState } from 'react';
import { AppBar } from '@/components/AppBar';
import { Button, Modal, Tag } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { t } from '@/services/copy';
import { course } from '@/services/courseData';
import { allAudioIds, approvedAudioCount, resolveAudioUrls } from '@/services/audio/audioPaths';
import { approvedImageCount } from '@/services/imageAssets';
import { activateUpdate, useSwUpdateState } from '@/services/swUpdates';
import { useApp } from '@/services/storage/AppContext';

function fmtBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function OfflinePage() {
  const { settings } = useApp();
  const { show } = useToast();
  const swState = useSwUpdateState();
  const [usedBytes, setUsedBytes] = useState<number | null>(null);
  const [downloading, setDownloading] = useState<number | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const est = await navigator.storage.estimate();
        if (!cancelled) setUsedBytes(est.usage ?? 0);
      } catch {
        /* 估算不可用时隐藏数值 */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const audioCount = approvedAudioCount();
  const imageCount = approvedImageCount();

  const downloadAll = async () => {
    const urls = allAudioIds().flatMap((id) => resolveAudioUrls(id));
    if (urls.length === 0) {
      show(t('copy.offline.downloadDone', { n: 0 }, settings?.zhAssist));
      return;
    }
    setDownloading(0);
    let ok = 0;
    for (let i = 0; i < urls.length; i++) {
      try {
        const res = await fetch(urls[i]);
        if (res.ok) ok++;
      } catch {
        /* 单条失败不阻断（离线下载场景） */
      }
      setDownloading(Math.round(((i + 1) / urls.length) * 100));
    }
    setDownloading(null);
    show(t('copy.offline.downloadDone', { n: ok }, settings?.zhAssist));
  };

  /** 删除旧版本缓存（保留最新一个 = 当前版本） */
  const clearUnused = async () => {
    const keys = await caches.keys();
    const wordsproutCaches = keys.filter((k) => k.startsWith('wordsprout-')).sort();
    wordsproutCaches.pop(); // 最新一个视为当前，保留
    let freed = 0;
    for (const key of wordsproutCaches) {
      try {
        await caches.delete(key);
        freed++;
      } catch {
        /* 忽略 */
      }
    }
    show(t('copy.offline.clearCacheDone', { size: `${freed}` }, settings?.zhAssist));
  };

  const clearAll = async () => {
    const keys = await caches.keys();
    for (const key of keys.filter((k) => k.startsWith('wordsprout-'))) {
      await caches.delete(key);
    }
    setConfirmClear(false);
    show(t('copy.offline.clearedAll', undefined, settings?.zhAssist));
  };

  const doUpdate = () => {
    void activateUpdate();
  };

  return (
    <div className="screen">
      <AppBar title={t('copy.offline.title', undefined, settings?.zhAssist)} />
      <div className="content">
        <div className="scroll">
          <div
            className="card"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '10px 16px',
              marginBottom: 12,
              background: 'var(--green-050)',
              boxShadow: 'none',
              border: '2px solid #CDE7D9',
            }}
          >
            <div style={{ fontSize: 28, lineHeight: 1 }}>✅</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', minWidth: 0 }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--green-700)' }}>
                {t('copy.offline.okBanner', undefined, settings?.zhAssist)}
              </div>
              <div className="evi" style={{ marginTop: 0 }}>
                {t('copy.offline.okBannerD', { version: course.version }, settings?.zhAssist)}
              </div>
            </div>
          </div>

          {swState === 'available' && (
            <div
              className="card"
              style={{
                background: 'var(--blue-100)',
                boxShadow: 'none',
                border: '2px dashed #8EC9E3',
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                flexWrap: 'wrap',
                marginBottom: 14,
              }}
            >
              <div style={{ fontSize: 40 }}>🔄</div>
              <div style={{ flex: 1, minWidth: 300 }}>
                <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--blue-ink)' }}>
                  {t('copy.offline.updateTitle', undefined, settings?.zhAssist)}
                </div>
                <div style={{ fontSize: 18, color: 'var(--blue-ink)', fontWeight: 600, lineHeight: 1.55, marginTop: 4 }}>
                  {t('copy.offline.updateDesc', undefined, settings?.zhAssist)}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <Button variant="ghost" size="sm">
                  {t('copy.offline.later', undefined, settings?.zhAssist)}
                </Button>
                <Button size="sm" onClick={doUpdate}>
                  {t('copy.offline.updateNow', undefined, settings?.zhAssist)}
                </Button>
              </div>
            </div>
          )}
          {swState === 'none' && (
            <div style={{ marginBottom: 14 }}>
              <Tag style={{ background: 'var(--green-100)', color: 'var(--green-700)' }}>
                ✅ {t('copy.offline.noUpdate', undefined, settings?.zhAssist)}
              </Tag>
            </div>
          )}

          <div className="card" style={{ marginBottom: 14 }}>
            {[
              {
                name: t('copy.offline.courseData', undefined, settings?.zhAssist),
                value: `${course.lessons.length} / ${course.lessons.length}`,
                desc: t('copy.offline.courseDataD', { n: course.lessons.length, v: course.version }, settings?.zhAssist),
                pct: 100,
              },
              {
                name: t('copy.offline.audioStats', undefined, settings?.zhAssist),
                value: `${audioCount} / ${audioCount}`,
                desc: t('copy.offline.audioStatsD', { n: audioCount }, settings?.zhAssist),
                pct: 100,
              },
              {
                name: t('copy.offline.wordImages', undefined, settings?.zhAssist),
                value: `${imageCount} / ${imageCount}`,
                desc: t('copy.offline.wordImagesD', { n: imageCount }, settings?.zhAssist),
                pct: 100,
              },
            ].map((r) => (
              <div key={r.name} style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                  <b style={{ fontSize: 19 }}>{r.name}</b>
                  <span style={{ fontSize: 19, fontWeight: 800, color: 'var(--green-700)' }}>{r.value}</span>
                </div>
                <div className="bar" style={{ height: 12, borderRadius: 999, background: 'var(--line)' }}>
                  <i style={{ display: 'block', height: '100%', borderRadius: 999, width: `${r.pct}%`, background: 'var(--green-500)' }} />
                </div>
                <div className="evi" style={{ marginTop: 4 }}>{r.desc}</div>
              </div>
            ))}
            <div className="evi" style={{ marginTop: 2 }}>
              {t('copy.offline.usedSpace', { size: usedBytes === null ? '—' : fmtBytes(usedBytes) }, settings?.zhAssist)}
            </div>
          </div>

          <div className="card" style={{ marginBottom: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Button size="sm" onClick={() => void downloadAll()} disabled={downloading !== null}>
              {downloading !== null
                ? t('copy.offline.downloading', { pct: downloading }, settings?.zhAssist)
                : t('copy.offline.downloadAll', undefined, settings?.zhAssist)}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void clearUnused()}>
              {t('copy.offline.clearCache', undefined, settings?.zhAssist)}
            </Button>
            <Button variant="danger-ghost" size="sm" onClick={() => setConfirmClear(true)}>
              {t('copy.offline.clearAll', undefined, settings?.zhAssist)}
            </Button>
          </div>

          <div className="card" style={{ fontSize: 18, color: 'var(--ink-500)', fontWeight: 600, lineHeight: 1.55 }}>
            {t('copy.offline.note', undefined, settings?.zhAssist)}
          </div>
        </div>
      </div>

      {confirmClear && (
        <Modal danger onClose={() => setConfirmClear(false)} ariaLabel="清理离线资源确认">
          <div className="m-em" style={{ marginBottom: -4 }}>⚠️</div>
          <h3 style={{ fontSize: 28 }}>{t('copy.offline.clearAllTitle', undefined, settings?.zhAssist)}</h3>
          <p>{t('copy.offline.clearAllBody', undefined, settings?.zhAssist)}</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="ghost" size="sm" onClick={() => setConfirmClear(false)}>
              {t('copy.modal.cancel', undefined, settings?.zhAssist)}
            </Button>
            <Button variant="danger" size="sm" onClick={() => void clearAll()}>
              {t('copy.modal.confirm', undefined, settings?.zhAssist)}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
