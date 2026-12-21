/**
 * G12 单词寻宝 word_hunt（PRD 5.2.1）
 * v1 以 3×3 词图网格承接（主题场景图为生产阻塞项 12.6，后续替换 grid 为场景图）。
 * 配置：promptAudio、options[]（9 个图片 ID）、answer（图片 ID）。
 * 交互：听词后在网格中找出目标；答错走宿主 S13/S47 流程。
 */
import { Button, PicFrame } from '@/components/ui';
import { t } from '@/services/copy';
import { getVocabularyByImage } from '@/services/courseData';
import type { ActivityComponentProps } from '../ActivityRenderer';

export function WordHunt({ activity, api }: ActivityComponentProps) {
  const zh = api.zhAssist;
  const options = (activity.options ?? []).filter((o) => o !== api.excludedValue);

  return (
    <>
      <div className="prompt">{t('copy.activity.g12Prompt', undefined, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g12Sub', undefined, zh)}</div>
      <div style={{ textAlign: 'center', marginBottom: 16 }}>
        <Button size="sm" onClick={api.playPrompt} disabled={api.phase !== 'answering' && api.phase !== 'retry' && api.phase !== 'hint2'}>
          🔊 {t('copy.activity.listenAgain', undefined, zh)}
        </Button>
      </div>
      <div className="opt-grid c3" style={{ gap: 12 }}>
        {options.map((imageId) => {
          const vocab = getVocabularyByImage(imageId);
          const isAnswer = imageId === activity.answer;
          return (
            <button
              key={imageId}
              className={`opt ${api.phase === 'hint2' && isAnswer ? 'hint-show' : ''}`}
              style={{ padding: 6 }}
              onClick={() => api.choose(imageId)}
              disabled={api.phase !== 'answering' && api.phase !== 'hint2'}
            >
              <PicFrame emoji={vocab?.emoji ?? '🖼️'} imageId={vocab?.image ?? imageId} className="picker" />
            </button>
          );
        })}
      </div>
    </>
  );
}
