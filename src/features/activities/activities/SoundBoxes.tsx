/**
 * G08 声音拆分 sound_boxes（PRD 5.2.1 / 3.4 音素分解，Elkonin 声音格点击版）
 * 配置：targetWord、soundCount、phonemeAudioIds[]（各音素音频，如 [letter_s, letter_i, letter_t]）
 * 交互（点击为主路径）：
 * - 听单词 → 每听到一个音点一下「👆 一个音」，格子逐一点亮
 * - 点超了（> soundCount）→ 温和提示 + 记录错误明细（判定不独立）
 * - 提前确认（< soundCount）→ 温和提示再听 + 记录错误明细
 * - 数满后出现每个音的播放按钮（音素示范），确认 → 正确反馈层
 */
import { useRef, useState } from 'react';
import { Button, PicFrame } from '@/components/ui';
import { t } from '@/services/copy';
import { useToast } from '@/components/Toast';
import { audioManager } from '@/services/audio/AudioManager';
import { getVocabularyByWord } from '@/services/courseData';
import type { ActivityComponentProps } from '../ActivityRenderer';

export function SoundBoxes({ activity, api, target }: ActivityComponentProps) {
  const { show } = useToast();
  const zh = api.zhAssist;
  const targetWord = String(activity.config.targetWord ?? '');
  const soundCount = Number(activity.config.soundCount ?? 3);
  const phonemeAudioIds = (activity.config.phonemeAudioIds as string[] | undefined) ?? [];
  const vocab = getVocabularyByWord(targetWord);

  const [filled, setFilled] = useState(0);
  const [flash, setFlash] = useState(false);
  // ref 计数：连续快速点击时状态闭包会过期，ref 同步更新保证点超判定正确
  const filledRef = useRef(0);

  const tapSound = () => {
    if (filledRef.current >= soundCount) {
      // 点超：温和提示 + 记录明细（不结束题目）
      api.recordMistake('extra');
      setFlash(true);
      show(t('copy.activity.g08Extra', undefined, zh));
      window.setTimeout(() => setFlash(false), 600);
      return;
    }
    filledRef.current += 1;
    setFilled(filledRef.current);
  };

  const clear = () => {
    filledRef.current = 0;
    setFilled(0);
  };

  const confirm = () => {
    if (filled < soundCount) {
      // 数少了：温和提示再听 + 记录明细（不结束题目）
      api.recordMistake('too-few');
      show(t('copy.activity.g08TooFew', undefined, zh));
      return;
    }
    api.confirmCorrect();
  };

  const full = filled === soundCount;

  return (
    <>
      <div className="prompt">{t('copy.activity.g08Prompt', { word: targetWord }, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g08Sub', undefined, zh)}</div>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 6 }}>
        <PicFrame emoji={vocab?.emoji ?? target.emoji ?? '🔤'} imageId={vocab?.image ?? target.imageId} className="inline" />
      </div>
      <div style={{ textAlign: 'center', marginBottom: 14 }}>
        <Button size="sm" onClick={api.playPrompt} disabled={api.phase !== 'answering' && api.phase !== 'retry' && api.phase !== 'hint2'}>
          🔊 {t('copy.activity.listenAgain', undefined, zh)}
        </Button>
      </div>

      <div className="word-slots" style={flash ? { border: 'none' } : undefined}>
        {Array.from({ length: soundCount }, (_, i) => (
          <div key={i} className={`letter-tile slot sm ${i < filled ? '' : 'empty'}`} style={flash && i === soundCount - 1 ? { borderColor: 'var(--gentle-error)' } : undefined}>
            {i < filled ? '●' : '?'}
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 22, justifyContent: 'center', marginTop: 20, flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="letter-tile sm" style={{ fontSize: 22 }} onClick={tapSound} disabled={full || api.phase !== 'answering'}>
          {t('copy.activity.g08Tap', undefined, zh)}
        </button>
        <Button variant="ghost" size="sm" onClick={clear} disabled={filled === 0}>
          {t('copy.activity.g08Clear', undefined, zh)}
        </Button>
        <Button size="sm" onClick={confirm} disabled={filled === 0 || api.phase !== 'answering'}>
          {t('copy.activity.g08Done', undefined, zh)}
        </Button>
      </div>

      {full && (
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
