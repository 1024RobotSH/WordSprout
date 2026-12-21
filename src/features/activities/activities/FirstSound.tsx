/**
 * G06 开头音侦探 first_sound（PRD 5.2.1 / 3.3 首音识别）
 * 两种配置形态（由 options 形态自动判断）：
 * a. 听音素找开头音相同的词：options 为词图 ID → 图片选项
 * b. 听单词找开头字母：options 为字母（如 "S"）→ 字母选项（Andika 字体）
 * 配置：promptAudio（音素或单词音频）、options[]、answer
 */
import { Button, PicFrame } from '@/components/ui';
import { t } from '@/services/copy';
import { getVocabularyByImage } from '@/services/courseData';
import type { ActivityComponentProps } from '../ActivityRenderer';

export function FirstSound({ activity, api }: ActivityComponentProps) {
  const zh = api.zhAssist;
  const options = (activity.options ?? []).filter((o) => o !== api.excludedValue);
  const imageMode = options.length > 0 && options.every((o) => o.startsWith('img_'));

  return (
    <>
      <div className="prompt">{t('copy.activity.g06Prompt', undefined, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g06Sub', undefined, zh)}</div>
      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <Button size="sm" onClick={api.playPrompt} disabled={api.phase !== 'answering' && api.phase !== 'retry' && api.phase !== 'hint2'}>
          🔊 {t('copy.activity.listenAgain', undefined, zh)}
        </Button>
      </div>
      {imageMode ? (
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
                <PicFrame emoji={vocab?.emoji ?? '🖼️'} imageId={vocab?.image} className="picker" />
                <div className="o-lbl">{vocab?.word ?? ''}</div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className={`opt-grid ${options.length === 3 ? 'c3' : 'c2'}`}>
          {options.map((letter) => (
            <button
              key={letter}
              className={`opt ${api.phase === 'hint2' && letter === activity.answer ? 'hint-show' : ''}`}
              onClick={() => api.choose(letter)}
              disabled={api.phase !== 'answering' && api.phase !== 'hint2'}
            >
              <div className="o-lbl letter">{letter}</div>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
