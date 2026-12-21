/**
 * G05 押韵小侦探 rhyme_detective（PRD 5.2.1 / 3.3 语音意识）
 * 配置：promptAudio（词 A 音频）、options[]（词图 ID）、answer（与 A 押韵的词图 ID）
 * 交互：听词 → 从图片中选押韵词（点击为主路径）；押韵数据由课程 JSON 配置保证（12.3 审核）。
 */
import { Button, PicFrame } from '@/components/ui';
import { t } from '@/services/copy';
import { getVocabularyByImage } from '@/services/courseData';
import type { ActivityComponentProps } from '../ActivityRenderer';

export function RhymeDetective({ activity, api }: ActivityComponentProps) {
  const zh = api.zhAssist;
  const options = (activity.options ?? []).filter((o) => o !== api.excludedValue);

  return (
    <>
      <div className="prompt">{t('copy.activity.g05Prompt', undefined, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g05Sub', undefined, zh)}</div>
      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <Button size="sm" onClick={api.playPrompt} disabled={api.phase !== 'answering' && api.phase !== 'retry' && api.phase !== 'hint2'}>
          🔊 {t('copy.activity.listenAgain', undefined, zh)}
        </Button>
      </div>
      <div className={`opt-grid ${options.length === 3 ? 'c3' : 'c2'}`}>
        {options.map((imageId) => {
          const vocab = getVocabularyByImage(imageId);
          const isAnswer = imageId === activity.answer;
          return (
            <button
              key={imageId}
              className={`opt ${api.phase === 'hint2' && isAnswer ? 'hint-show' : ''}`}
              onClick={() => api.choose(imageId)}
              disabled={api.phase !== 'answering' && api.phase !== 'hint2'}
            >
              <PicFrame emoji={vocab?.emoji ?? '🖼️'} imageId={vocab?.image ?? imageId} className="picker" />
              <div className="o-lbl">{vocab?.word ?? ''}</div>
            </button>
          );
        })}
      </div>
    </>
  );
}
