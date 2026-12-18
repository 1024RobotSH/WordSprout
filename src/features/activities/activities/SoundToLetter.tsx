/**
 * G03 听音找字母 sound_to_letter（PRD 5.2.1）
 * 配置：promptAudio（字母音）、options[]（字母，如 "Ss"）、answer
 * 字母音须人工核验（禁止 TTS 字母名替代）；字母使用 Andika 教学字体。
 */
import { Button } from '@/components/ui';
import { t } from '@/services/copy';
import type { ActivityComponentProps } from '../ActivityRenderer';

export function SoundToLetter({ activity, api }: ActivityComponentProps) {
  const zh = api.zhAssist;
  const options = (activity.options ?? []).filter((o) => o !== api.excludedValue);

  return (
    <>
      <div className="prompt">{t('copy.activity.g03Prompt', undefined, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g03Sub', undefined, zh)}</div>
      <div style={{ textAlign: 'center', marginBottom: 22 }}>
        <Button size="sm" onClick={api.playPrompt} disabled={api.phase !== 'answering' && api.phase !== 'retry' && api.phase !== 'hint2'}>
          🔊 {t('copy.activity.listenAgain', undefined, zh)}
        </Button>
      </div>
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
    </>
  );
}
