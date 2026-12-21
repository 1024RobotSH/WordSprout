/**
 * G10 看图说话 look_speak（PRD 5.2.1 / 7.3 口语表达）
 * 口语是练习不是考核：图 + 示范音频（可慢速 0.75×）+ 跟读等待 → 「我说完啦」完成。
 * V1 不自动评分：口语掌握等级由家长在家长中心「口语观察」（S40）标记（8.6.1）；
 * 本活动只产生练习痕迹证据（skill=speaking），不参与自动掌握判定（computeSpeakingMastery
 * 只读取携带 speakingLevel 的家长标记）。
 */
import { Button, PicFrame } from '@/components/ui';
import { t } from '@/services/copy';
import { audioManager } from '@/services/audio/AudioManager';
import { getVocabularyByWord } from '@/services/courseData';
import type { ActivityComponentProps } from '../ActivityRenderer';

export function LookSpeak({ activity, api, target }: ActivityComponentProps) {
  const zh = api.zhAssist;
  const targetWord = String(activity.config.targetWord ?? target.word ?? '');
  const vocab = getVocabularyByWord(targetWord);
  const audioId = vocab?.audio ?? activity.promptAudio ?? null;

  return (
    <>
      <div className="prompt">{t('copy.activity.g10Prompt', undefined, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g10Sub', undefined, zh)}</div>
      <div style={{ display: 'flex', justifyContent: 'center', margin: '4px 0 8px' }}>
        <PicFrame emoji={vocab?.emoji ?? target.emoji ?? '🖼️'} imageId={vocab?.image ?? target.imageId} className="hero" />
      </div>
      {vocab && <div className="o-lbl letter" style={{ textAlign: 'center', fontSize: 30, marginBottom: 8 }}>{vocab.word}</div>}
      <div style={{ display: 'flex', gap: 14, justifyContent: 'center', marginBottom: 18, flexWrap: 'wrap' }}>
        {audioId && (
          <>
            <Button size="sm" onClick={() => { audioManager.setSlowRate(false); void audioManager.play(audioId, api.accent); }}>
              🔊 {t('copy.activity.listenAgain', undefined, zh)}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => { audioManager.setSlowRate(true); void audioManager.play(audioId, api.accent); }}>
              🐢 {t('copy.player.slow', undefined, zh)}
            </Button>
          </>
        )}
      </div>
      <div style={{ textAlign: 'center', marginBottom: 14 }}>
        <span className="prof" style={{ fontSize: 18 }}>👄 {t('copy.player.clickHint', undefined, zh)}</span>
      </div>
      <div style={{ textAlign: 'center' }}>
        <Button size="sm" onClick={api.confirmCorrect}>
          {t('copy.activity.g10Done', undefined, zh)}
        </Button>
        <p style={{ fontSize: 15, color: 'var(--ink-400)', fontWeight: 600, marginTop: 10 }}>
          {t('copy.activity.g10ParentNote', undefined, zh)}
        </p>
      </div>
    </>
  );
}
