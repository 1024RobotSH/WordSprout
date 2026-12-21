/**
 * G01 听音寻图 listen_choose_image / G11 听句选场景 listen_choose_scene（PRD 5.2.1）
 * 配置：promptAudio（单词或句子音频）、options[]（图片 ID）、answer（图片 ID）
 * 听单词/句子，从图片中选择目标；选项为词图（原型 Emoji 占位，正式版 512×512 PNG）。
 * G11 的场景图为生产阻塞项（12.6），v1 以词图选项承接句子理解。
 */
import { Button, PicFrame } from '@/components/ui';
import { t } from '@/services/copy';
import { getVocabularyByImage } from '@/services/courseData';
import type { ActivityComponentProps } from '../ActivityRenderer';

export function ListenChooseImage({ activity, api, target }: ActivityComponentProps) {
  const zh = api.zhAssist;
  const options = (activity.options ?? []).filter((o) => o !== api.excludedValue);
  const isSentence = activity.type === 'listen_choose_scene';

  return (
    <>
      <div className="prompt">{isSentence
        ? t('copy.activity.g11Prompt', undefined, zh)
        : t('copy.activity.g01Prompt', { word: target.word ?? '' }, zh)}</div>
      <div className="prompt-sub">{isSentence
        ? t('copy.activity.g11Sub', undefined, zh)
        : t('copy.activity.g01Sub', undefined, zh)}</div>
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
              <PicFrame emoji={vocab?.emoji ?? '🖼️'} imageId={vocab?.image} className="picker" />
              <div className="o-lbl">{vocab?.word ?? ''}</div>
            </button>
          );
        })}
      </div>
    </>
  );
}
