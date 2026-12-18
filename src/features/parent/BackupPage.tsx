/**
 * S23/S43 备份与恢复（PRD 11.2.1）
 * - 导出：全部档案数据打包为本地 JSON 下载（不上传）
 * - 恢复：选择文件 → 格式/版本校验（损坏拒绝、不动现有数据）→ 变更预览 →
 *   合并（默认，较新优先、设置本机优先、掌握重算）/ 覆盖（二次确认）/ 取消
 * - 恢复原子应用（单一事务，失败回滚）；完成后记录 BackupMetadata 并展示最近一次
 */
import { useEffect, useRef, useState } from 'react';
import { AppBar } from '@/components/AppBar';
import { Button, Modal } from '@/components/ui';
import { t } from '@/services/copy';
import { useApp } from '@/services/storage/AppContext';
import { useToast } from '@/components/Toast';
import { exportBackup, latestRestoreMeta, restoreBackup, type RestoreResult } from '@/services/backup/backupService';
import type { BackupMetadata } from '@/data/entities';

const APP_VERSION = '0.1.0';

export function BackupPage() {
  const { settings, reloadProfiles } = useApp();
  const { show } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ data: unknown; preview: RestoreResult } | null>(null);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [lastMeta, setLastMeta] = useState<BackupMetadata | null | undefined>(undefined);
  const zh = settings?.zhAssist;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const meta = await latestRestoreMeta();
      if (!cancelled) setLastMeta(meta);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const doExport = async () => {
    const file = await exportBackup(APP_VERSION);
    const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wordsprout-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    show(t('copy.backup.exportDone', undefined, zh));
  };

  const onFileChosen = async (file: File) => {
    try {
      const data: unknown = JSON.parse(await file.text());
      const result = await restoreBackup(data, 'merge', APP_VERSION); // 校验+预览（不实际应用）
      setPending({ data, preview: result });
    } catch {
      show(t('copy.backup.failed', undefined, zh));
    }
  };

  const applyRestore = async (mode: 'merge' | 'overwrite') => {
    if (!pending) return;
    const result = await restoreBackup(pending.data, mode, APP_VERSION);
    setPending(null);
    setConfirmOverwrite(false);
    if (result.ok) {
      await reloadProfiles();
      setLastMeta(await latestRestoreMeta());
      show(t('copy.backup.restored', undefined, zh));
    } else {
      show(`${t('copy.backup.failed', undefined, zh)}：${result.errors[0] ?? ''}`);
    }
  };

  return (
    <div className="screen">
      <AppBar title={t('copy.backup.title', undefined, zh)} />
      <div className="content">
        <div className="scroll">
          <p style={{ fontSize: 18, color: 'var(--ink-500)', fontWeight: 700, margin: '0 0 16px' }}>
            🔒 {t('copy.backup.sub', undefined, zh)}
          </p>

          <div className="card" style={{ marginBottom: 12, padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 14, textAlign: 'left', boxShadow: 'none' }}>
            <div style={{ fontSize: 34 }}>📤</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--ink-900)' }}>{t('copy.backup.export', undefined, zh)}</div>
              <div style={{ fontSize: 16, color: 'var(--ink-400)', fontWeight: 600 }}>{t('copy.backup.exportD', undefined, zh)}</div>
            </div>
            <Button size="sm" onClick={() => void doExport()}>{t('copy.backup.export', undefined, zh)}</Button>
          </div>

          <div className="card" style={{ marginBottom: 12, padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 14, textAlign: 'left', boxShadow: 'none' }}>
            <div style={{ fontSize: 34 }}>📥</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--ink-900)' }}>{t('copy.backup.import', undefined, zh)}</div>
              <div style={{ fontSize: 16, color: 'var(--ink-400)', fontWeight: 600 }}>{t('copy.backup.importD', undefined, zh)}</div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onFileChosen(f);
                e.target.value = '';
              }}
            />
            <Button size="sm" onClick={() => fileRef.current?.click()}>{t('copy.backup.chooseFile', undefined, zh)}</Button>
          </div>

          <div className="card" style={{ padding: '12px 16px', textAlign: 'left', background: 'var(--green-050)', boxShadow: 'none' }}>
            <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--ink-500)' }}>
              🕓{' '}
              {lastMeta === undefined
                ? '…'
                : lastMeta === null
                  ? t('copy.backup.none', undefined, zh)
                  : t(
                      'copy.backup.lastRestore',
                      {
                        when: new Date(lastMeta.createdAt).toLocaleString(),
                        mode: lastMeta.mode === 'overwrite' ? t('copy.backup.modeOverwrite', undefined, zh) : t('copy.backup.modeMerge', undefined, zh),
                      },
                      zh,
                    )}
            </div>
          </div>
        </div>
      </div>

      {pending && !pending.preview.ok && (
        <Modal danger onClose={() => setPending(null)} ariaLabel="恢复失败">
          <div className="m-em" style={{ marginBottom: -4 }}>⚠️</div>
          <h3 style={{ fontSize: 26 }}>{t('copy.backup.failed', undefined, zh)}</h3>
          <p style={{ margin: '12px 0 16px', fontSize: 18 }}>{pending.preview.errors[0] ?? ''}</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button size="sm" onClick={() => setPending(null)}>{t('copy.modal.cancel', undefined, zh)}</Button>
          </div>
        </Modal>
      )}

      {pending && pending.preview.ok && (
        <Modal onClose={() => setPending(null)} ariaLabel="恢复预览">
          <h3 style={{ fontSize: 26 }}>{t('copy.backup.previewTitle', undefined, zh)}</h3>
          <div style={{ margin: '12px 0', textAlign: 'left', fontSize: 18, fontWeight: 600, lineHeight: 1.7 }}>
            {pending.preview.preview && (
              <>
                {pending.preview.preview.newProfileCount > 0 && (
                  <div>➕ {t('copy.backup.previewNew', { n: pending.preview.preview.newProfileCount }, zh)}</div>
                )}
                {pending.preview.preview.profileCount - pending.preview.preview.newProfileCount > 0 && (
                  <div>🔀 {t('copy.backup.previewOverlap', { n: pending.preview.preview.profileCount - pending.preview.preview.newProfileCount }, zh)}</div>
                )}
              </>
            )}
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="ghost" size="sm" onClick={() => setPending(null)}>{t('copy.backup.cancel', undefined, zh)}</Button>
            <Button variant="danger" size="sm" onClick={() => setConfirmOverwrite(true)}>{t('copy.backup.overwrite', undefined, zh)}</Button>
            <Button size="sm" onClick={() => void applyRestore('merge')}>{t('copy.backup.merge', undefined, zh)}</Button>
          </div>
        </Modal>
      )}

      {confirmOverwrite && (
        <Modal danger onClose={() => setConfirmOverwrite(false)} ariaLabel="覆盖确认">
          <div className="m-em" style={{ marginBottom: -4 }}>⚠️</div>
          <h3 style={{ fontSize: 26 }}>{t('copy.backup.overwriteTitle', undefined, zh)}</h3>
          <p style={{ margin: '12px 0 16px', fontSize: 18 }}>{t('copy.backup.overwriteBody', undefined, zh)}</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="ghost" size="sm" onClick={() => setConfirmOverwrite(false)}>{t('copy.modal.cancel', undefined, zh)}</Button>
            <Button variant="danger" size="sm" onClick={() => void applyRestore('overwrite')}>{t('copy.modal.confirm', undefined, zh)}</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
