/**
 * G08 声音拆分 sound_boxes（PRD 5.2.1 / 3.4 音素分解，Elkonin 声音格点击版）
 * 配置：targetWord、soundCount、phonemeAudioIds[]（各音素音频，如 [letter_s, letter_i, letter_t]）
 * 交互（点击为主路径）：
 * - 听单词 → 每听到一个音点一下「👆 一个音」，自己决定数到几个（不预先显示答案格数）
 * - 点「数好了」时判定：少于或多于目标音数 → 温和提示 + 记录错误明细（判定不独立）
 * - 数对后确认 → 正确反馈层；答错后给出每个音的播放按钮作为提示
 */
import { useState } from 'react';
import { Button, PicFrame } from '@/components/ui';
import { t } from '@/services/copy';
import { useToast } from '@/components/Toast';
import { audioManager } from '@/services/audio/AudioManager';
import { getVocabularyByWord } from '@/services/courseData';
import type { ActivityComponentProps } from '../ActivityRenderer';

/** 最多可点的次数上限（与答案无关，避免提前暴露目标音数） */
const MAX_TAPS = 6;

export function SoundBoxes({ activity, api, target }: ActivityComponentProps) {
  const { show } = useToast();
  const zh = api.zhAssist;
  const targetWord = String(activity.config.targetWord ?? '');
  const soundCount = Number(activity.config.soundCount ?? 3);
  const phonemeAudioIds = (activity.config.phonemeAudioIds as string[] | undefined) ?? [];
  const vocab = getVocabularyByWord(targetWord);

  const [filled, setFilled] = useState(0);
  const [showPhonemes, setShowPhonemes] = useState(false);

  const tapSound = () => {
    setFilled((n) => Math.min(MAX_TAPS, n + 1));
  };

  const clear = () => {
    setFilled(0);
  };

  const confirm = () => {
    if (filled < soundCount) {
      // 数少了：温和提示再听 + 记录明细（不结束题目）
      api.recordMistake('too-few');
      setShowPhonemes(true);
      show(t('copy.activity.g08TooFew', undefined, zh));
      return;
    }
    if (filled > soundCount) {
      // 数多了：温和提示再听 + 记录明细（不结束题目）
      api.recordMistake('extra');
      setShowPhonemes(true);
      show(t('copy.activity.g08Extra', undefined, zh));
      return;
    }
    api.confirmCorrect();
  };

  return (
    <>
      <div className="prompt">{t('copy.activity.g08Prompt', { word: targetWord }, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g08Sub', undefined, zh)}</div>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 6 }}>
        <PicFrame emoji={vocab?.emoji ?? target.emoji ?? '🔤'} imageId={vocab?.image ?? target.imageId} className="inline" />
      </div>
      <div style={{ textAlign: 'center', marginBottom: 10 }}>
        <Button size="sm" onClick={api.playPrompt} disabled={api.phase !== 'answering' && api.phase !== 'retry' && api.phase !== 'hint2'}>
          🔊 {t('copy.activity.listenAgain', undefined, zh)}
        </Button>
      </div>

      <div className="sound-dots" role="status" aria-live="polite" aria-label={`已数 ${filled} 个音`}>
        {filled === 0 ? (
          <span className="sound-dots-empty">{t('copy.activity.g08TapHint', undefined, zh)}</span>
        ) : (
          Array.from({ length: filled }, (_, i) => (
            <span key={i} className="sound-dot">
              {i + 1}
            </span>
          ))
        )}
      </div>

      <div style={{ display: 'flex', gap: 22, justifyContent: 'center', marginTop: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          className="letter-tile sm"
          style={{ fontSize: 22 }}
          onClick={tapSound}
          disabled={filled >= MAX_TAPS || api.phase !== 'answering'}
        >
          {t('copy.activity.g08Tap', undefined, zh)}
        </button>
        <Button variant="ghost" size="sm" onClick={clear} disabled={filled === 0}>
          {t('copy.activity.g08Clear', undefined, zh)}
        </Button>
        <Button size="sm" onClick={confirm} disabled={filled === 0 || api.phase !== 'answering'}>
          {t('copy.activity.g08Done', undefined, zh)}
        </Button>
      </div>

      {showPhonemes && phonemeAudioIds.length > 0 && (
        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--ink-500)', marginBottom: 8 }}>
            {t('copy.activity.g08EachSound', undefined, zh)}
          </div>
          <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
            {phonemeAudioIds.map((audioId, i) => (
              <button key={`${audioId}-${i}`} className="speak-lv" onClick={() => void audioManager.play(audioId, api.accent)}>
                🔊 {i + 1}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
