/**
 * G16 翻牌配对 match_clear（PRD 5.2.1 / 9.5 游戏化扩展）
 * 记忆翻牌：config.cards = 图片 ID 数组（每张出现两次，组件内固定种子洗牌）；
 * 点开两张，相同则配对成功，不同则翻回并记录明细（判定不独立）；
 * 全部配对后「完成」确认 → 正确反馈层。
 */
import { useMemo, useState } from 'react';
import { Button, PicFrame } from '@/components/ui';
import { t } from '@/services/copy';
import { getVocabularyByImage } from '@/services/courseData';
import type { ActivityComponentProps } from '../ActivityRenderer';

export function MatchClear({ activity, api }: ActivityComponentProps) {
  const zh = api.zhAssist;
  const cards = useMemo(() => {
    const ids = (activity.config.cards as string[] | undefined) ?? [];
    const deck = [...ids, ...ids];
    // 固定种子 Fisher-Yates：同配置下布局确定
    let seed = 7;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }, [activity.config.cards]);

  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [flashWrong, setFlashWrong] = useState<number[]>([]);

  const allDone = matched.size === cards.length / 2;

  const tapCard = (index: number) => {
    if (open.length === 2 || open.includes(index) || matched.has(cards[index])) return;
    const next = [...open, index];
    if (next.length === 2) {
      const [a, b] = next;
      if (cards[a] === cards[b]) {
        const done = new Set(matched);
        done.add(cards[a]);
        setMatched(done);
        setOpen([]);
      } else {
        // 翻错：记录明细（判定不独立）+ 短暂展示后翻回
        api.recordMistake(`${cards[a]}≠${cards[b]}`);
        setOpen(next);
        setFlashWrong(next);
        window.setTimeout(() => {
          setOpen([]);
          setFlashWrong([]);
        }, 800);
      }
    } else {
      setOpen(next);
    }
  };

  return (
    <>
      <div className="prompt">{t('copy.activity.g16Prompt', undefined, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g16Sub', undefined, zh)}</div>
      <div className="opt-grid c4" style={{ gap: 12, maxWidth: 560, margin: '0 auto 18px' }}>
        {cards.map((imageId, i) => {
          const vocab = getVocabularyByImage(imageId);
          const shown = open.includes(i) || matched.has(imageId);
          const wrong = flashWrong.includes(i);
          return (
            <button
              key={`${imageId}-${i}`}
              className={`opt ${wrong ? '' : ''}`}
              style={{
                padding: 6,
                ...(wrong ? { background: 'var(--gentle-error-bg)', borderColor: 'var(--gentle-error)' } : {}),
                ...(matched.has(imageId) ? { opacity: 0.55 } : {}),
              }}
              onClick={() => tapCard(i)}
            >
              <PicFrame emoji={shown ? vocab?.emoji ?? '❓' : '❓'} imageId={shown ? vocab?.image : undefined} className="picker" />
            </button>
          );
        })}
      </div>
      <div style={{ textAlign: 'center' }}>
        <Button size="sm" onClick={api.confirmCorrect} disabled={!allDone}>
          {t('copy.activity.g16Done', undefined, zh)}
        </Button>
      </div>
    </>
  );
}
