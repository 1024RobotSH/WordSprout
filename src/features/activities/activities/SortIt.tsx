/**
 * G17 分类排序 sort_it（PRD 5.2.1 / 语言运用证据）
 * 配置：config.bins = [{ key, label, imageIds[] }]，config.mixed = 打乱的图片 ID 列表。
 * 交互：点图片 → 点"家"（分类桶）；放错 → 温和提示 + 记录明细（判定不独立）+ 图片弹回；
 * 全部送回 → 「完成」确认 → 正确反馈层。
 */
import { useState } from 'react';
import { Button, PicFrame } from '@/components/ui';
import { t } from '@/services/copy';
import { useToast } from '@/components/Toast';
import { getVocabularyByImage } from '@/services/courseData';
import type { ActivityComponentProps } from '../ActivityRenderer';

interface Bin {
  key: string;
  label: string;
  imageIds: string[];
}

export function SortIt({ activity, api }: ActivityComponentProps) {
  const { show } = useToast();
  const zh = api.zhAssist;
  const bins = (activity.config.bins as Bin[] | undefined) ?? [];
  const mixed = (activity.config.mixed as string[] | undefined) ?? [];
  const [placed, setPlaced] = useState<Record<string, string>>({}); // imageId → binKey
  const [selected, setSelected] = useState<string | null>(null);
  const [flashWrong, setFlashWrong] = useState<string | null>(null);

  const allDone = mixed.every((id) => placed[id]);

  const tapImage = (imageId: string) => {
    if (placed[imageId]) return;
    setSelected(imageId === selected ? null : imageId);
  };

  const tapBin = (bin: Bin) => {
    if (!selected) return;
    const imageId = selected;
    const target = bins.find((b) => b.imageIds.includes(imageId));
    if (target?.key === bin.key) {
      setPlaced((prev) => ({ ...prev, [imageId]: bin.key }));
      setSelected(null);
    } else {
      api.recordMistake(`${imageId}→${bin.key}`);
      setFlashWrong(bin.key);
      setSelected(null);
      show(t('copy.activity.g17Wrong', undefined, zh));
      window.setTimeout(() => setFlashWrong(null), 500);
    }
  };

  return (
    <>
      <div className="prompt">{t('copy.activity.g17Prompt', undefined, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g17Sub', undefined, zh)}</div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 26, margin: '10px 0 18px', flexWrap: 'wrap' }}>
        {bins.map((bin) => (
          <button
            key={bin.key}
            className="card"
            style={{
              minWidth: 200,
              padding: '14px 16px',
              textAlign: 'center',
              boxShadow: 'none',
              border: flashWrong === bin.key ? '4px solid var(--gentle-error)' : '4px dashed var(--green-100)',
            }}
            onClick={() => tapBin(bin)}
          >
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--ink-900)', marginBottom: 8 }}>🏠 {bin.label}</div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', minHeight: 64 }}>
              {mixed
                .filter((id) => placed[id] === bin.key)
                .map((id) => {
                  const vocab = getVocabularyByImage(id);
                  return (
                    <span key={id} style={{ fontSize: 30 }}>
                      {vocab?.emoji ?? '🖼️'}
                    </span>
                  );
                })}
            </div>
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 18 }}>
        {mixed.map((imageId) => {
          const vocab = getVocabularyByImage(imageId);
          if (placed[imageId]) return null;
          return (
            <button
              key={imageId}
              className={`opt ${selected === imageId ? 'hint-show' : ''}`}
              style={{ padding: 6, borderWidth: 4 }}
              onClick={() => tapImage(imageId)}
            >
              <PicFrame emoji={vocab?.emoji ?? '🖼️'} imageId={vocab?.image ?? imageId} className="picker" />
            </button>
          );
        })}
      </div>
      <div style={{ textAlign: 'center' }}>
        <Button size="sm" onClick={api.confirmCorrect} disabled={!allDone}>
          {t('copy.activity.g17Done', undefined, zh)}
        </Button>
      </div>
    </>
  );
}
