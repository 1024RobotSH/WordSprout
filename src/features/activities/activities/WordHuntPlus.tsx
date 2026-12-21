/**
 * G18 单词寻宝进阶 word_hunt_plus（PRD 5.2.1）
 * 配置：config.targets[]（需找齐的图片 ID）、config.options[]（场景网格中的全部图片 ID，缺省取 targets）。
 * 交互：在网格中依次点中全部目标；点错记录明细并温和提示；找齐 → 完成确认。
 * v1 以词图网格承接主题场景图（12.6 生产后替换为场景热点）。
 */
import { useState } from 'react';
import { Button, PicFrame } from '@/components/ui';
import { t } from '@/services/copy';
import { useToast } from '@/components/Toast';
import { audioManager } from '@/services/audio/AudioManager';
import { getVocabularyByImage } from '@/services/courseData';
import type { ActivityComponentProps } from '../ActivityRenderer';

export function WordHuntPlus({ activity, api }: ActivityComponentProps) {
  const { show } = useToast();
  const zh = api.zhAssist;
  const targets = (activity.config.targets as string[] | undefined) ?? [];
  const options = (activity.config.options as string[] | undefined) ?? targets;
  const [found, setFound] = useState<string[]>([]);
  const allFound = targets.length > 0 && targets.every((id) => found.includes(id));

  const tap = (imageId: string) => {
    if (found.includes(imageId)) return;
    if (targets.includes(imageId)) {
      setFound((prev) => [...prev, imageId]);
    } else {
      api.recordMistake(`g18:${imageId}`);
      show(t('copy.activity.g18Wrong', undefined, zh));
    }
  };

  return (
    <>
      <div className="prompt">{t('copy.activity.g18Prompt', undefined, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g18Sub', undefined, zh)}</div>
      <div className="target-words">
        {targets.map((imageId) => {
          const vocab = getVocabularyByImage(imageId);
          const isFound = found.includes(imageId);
          return (
            <button
              key={imageId}
              className={`target-word ${isFound ? 'found' : ''}`}
              onClick={() => void audioManager.play(vocab?.audio ?? imageId, api.accent)}
            >
              <span aria-hidden="true">🔊</span>
              <span>{vocab?.word ?? imageId}</span>
              {zh && vocab?.meaningZh && <span className="zh">{vocab.meaningZh}</span>}
              {isFound && <span aria-hidden="true">✅</span>}
            </button>
          );
        })}
      </div>
      <div className="opt-grid c3" style={{ gap: 12 }}>
        {options.map((imageId) => {
          const vocab = getVocabularyByImage(imageId);
          const isFound = found.includes(imageId);
          return (
            <button
              key={imageId}
              className={`opt ${isFound ? 'correct' : ''}`}
              style={{ padding: 6, minHeight: 120, opacity: isFound ? 0.7 : 1 }}
              onClick={() => tap(imageId)}
              disabled={isFound}
            >
              <PicFrame emoji={vocab?.emoji ?? '🖼️'} imageId={vocab?.image ?? imageId} className="picker" />
            </button>
          );
        })}
      </div>
      <div style={{ textAlign: 'center', marginTop: 16 }}>
        <Button size="sm" onClick={api.confirmCorrect} disabled={!allFound}>
          {t('copy.activity.g18Done', undefined, zh)}
        </Button>
      </div>
    </>
  );
}
