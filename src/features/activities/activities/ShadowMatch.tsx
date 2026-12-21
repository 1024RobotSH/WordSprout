/**
 * G19 神奇影子 shadow_match（PRD 5.2.1 / 9.5 游戏化扩展）
 * 影子由词图 Emoji 以 CSS filter 生成剪影（正式影子图随 12.6 场景图生产替换）。
 * 配置：config.pairs = [{ image: 词图 ID, word: 单词 }]。
 * 交互：点影子 → 点彩色图片；点错记录明细（判定不独立）+ 温和回弹；全部配对后确认。
 */
import { useState } from 'react';
import { Button, PicFrame } from '@/components/ui';
import { t } from '@/services/copy';
import { getVocabularyByImage } from '@/services/courseData';
import type { ActivityComponentProps } from '../ActivityRenderer';

interface Pair {
  image: string;
  word: string;
}

const SHADOW_STYLE = { filter: 'brightness(0) opacity(0.55)', transform: 'scaleX(-1)' } as const;

export function ShadowMatch({ activity, api }: ActivityComponentProps) {
  const zh = api.zhAssist;
  const pairs = (activity.config.pairs as Pair[] | undefined) ?? [];
  const [selected, setSelected] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [flashWrong, setFlashWrong] = useState<string | null>(null);

  const allDone = matched.size === pairs.length;

  const tapShadow = (image: string) => {
    if (matched.has(image)) return;
    setSelected(image === selected ? null : image);
  };

  const tapImage = (image: string) => {
    if (!selected) return;
    if (selected === image) {
      const next = new Set(matched);
      next.add(image);
      setMatched(next);
      setSelected(null);
    } else {
      api.recordMistake(`${selected}→${image}`);
      setFlashWrong(image);
      setSelected(null);
      window.setTimeout(() => setFlashWrong(null), 500);
    }
  };

  return (
    <>
      <div className="prompt">{t('copy.activity.g19Prompt', undefined, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g19Sub', undefined, zh)}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto auto', justifyContent: 'center', columnGap: 120 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {pairs.map((p) => {
            const vocab = getVocabularyByImage(p.image);
            return (
              <button
                key={`shadow-${p.image}`}
                className={`opt ${matched.has(p.image) ? 'matched' : selected === p.image ? 'hint-show' : ''}`}
                style={{ padding: 10, borderWidth: 4 }}
                onClick={() => tapShadow(p.image)}
              >
                <span style={{ ...SHADOW_STYLE, fontSize: 56, display: 'inline-block' }} aria-hidden="true">
                  {vocab?.emoji ?? '🖼️'}
                </span>
              </button>
            );
          })}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {pairs.map((p) => {
            const vocab = getVocabularyByImage(p.image);
            return (
              <button
                key={`img-${p.image}`}
                className={`opt ${matched.has(p.image) ? 'matched' : ''}`}
                style={{
                  padding: 10,
                  borderWidth: 4,
                  ...(flashWrong === p.image ? { background: 'var(--gentle-error-bg)', borderColor: 'var(--gentle-error)' } : {}),
                }}
                onClick={() => tapImage(p.image)}
              >
                <PicFrame emoji={vocab?.emoji ?? '🖼️'} imageId={vocab?.image} className="picker" />
              </button>
            );
          })}
        </div>
      </div>
      <div style={{ textAlign: 'center', marginTop: 18 }}>
        <Button size="sm" onClick={api.confirmCorrect} disabled={!allDone}>
          {t('copy.activity.g19Done', undefined, zh)}
        </Button>
      </div>
    </>
  );
}
