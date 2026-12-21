/**
 * G02 看图选词 look_choose_word（PRD 5.2.1）
 * 配置：promptImage（图片 ID）、options[]（单词）、answer（单词）
 * 选项为文字（Andika 教学字母体，单层 a/g）；点击即选。
 */
import { PicFrame } from '@/components/ui';
import { t } from '@/services/copy';
import { getVocabularyByImage } from '@/services/courseData';
import type { ActivityComponentProps } from '../ActivityRenderer';

export function LookChooseWord({ activity, api }: ActivityComponentProps) {
  const zh = api.zhAssist;
  const options = (activity.options ?? []).filter((o) => o !== api.excludedValue);
  const promptVocab = activity.promptImage ? getVocabularyByImage(activity.promptImage) : undefined;

  return (
    <>
      <div className="prompt">{t('copy.activity.g02Prompt', undefined, zh)}</div>
      <div style={{ display: 'flex', justifyContent: 'center', margin: '0 0 18px' }}>
        <PicFrame emoji={promptVocab?.emoji ?? '🖼️'} imageId={promptVocab?.image} className="hero" />
      </div>
      <div className={`opt-grid ${options.length === 3 ? 'c3' : 'c2'}`}>
        {options.map((word) => (
          <button
            key={word}
            className={`opt ${api.phase === 'hint2' && word === activity.answer ? 'hint-show' : ''}`}
            onClick={() => api.choose(word)}
            disabled={api.phase !== 'answering' && api.phase !== 'hint2'}
          >
            <div className="o-lbl">{word}</div>
          </button>
        ))}
      </div>
    </>
  );
}
