/**
 * G14 故事排序 story_sequence（PRD 5.2.1）
 * 配置：config.tiles = [{ emoji, label?, order }]（order 从 1 开始的正确顺序）。
 * 交互：按故事正确顺序依次点选图块；点错记录明细并温和提示；全部排好 → 完成确认。
 */
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui';
import { t } from '@/services/copy';
import { useToast } from '@/components/Toast';
import type { ActivityComponentProps } from '../ActivityRenderer';

interface Tile {
  emoji: string;
  label?: string;
  order: number;
}

export function StorySequence({ activity, api }: ActivityComponentProps) {
  const { show } = useToast();
  const zh = api.zhAssist;
  const tiles = useMemo(() => (activity.config.tiles as Tile[] | undefined) ?? [], [activity.config.tiles]);
  const ordered = useMemo(() => [...tiles].sort((a, b) => a.order - b.order), [tiles]);
  // 固定种子洗牌，保证每次进入题面顺序一致（测试可复现）
  const shuffled = useMemo(() => {
    const arr = [...tiles];
    let seed = 17;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }, [tiles]);
  const [placed, setPlaced] = useState<number[]>([]);
  const done = tiles.length > 0 && placed.length === tiles.length;

  const tapTile = (tile: Tile) => {
    if (placed.includes(tile.order)) return;
    const expected = ordered[placed.length];
    if (expected && tile.order === expected.order) {
      setPlaced((prev) => [...prev, tile.order]);
    } else {
      api.recordMistake(`g14:${tile.order}`);
      show(t('copy.activity.g14Wrong', undefined, zh));
    }
  };

  return (
    <>
      <div className="prompt">{t('copy.activity.g14Prompt', undefined, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g14Sub', undefined, zh)}</div>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', margin: '8px 0 14px', flexWrap: 'wrap', minHeight: 42 }}>
        {placed.map((o, i) => {
          const tile = ordered.find((x) => x.order === o);
          return (
            <span key={o} className="chip" style={{ fontSize: 18, padding: '6px 14px' }}>
              {i + 1}. {tile?.emoji} {tile?.label ?? ''}
            </span>
          );
        })}
      </div>
      <div className="opt-grid c3" style={{ gap: 14 }}>
        {shuffled.map((tile) => (
          <button
            key={tile.order}
            className={`opt ${placed.includes(tile.order) ? 'correct' : ''}`}
            style={{ minHeight: 130, padding: 10 }}
            onClick={() => tapTile(tile)}
            disabled={placed.includes(tile.order)}
          >
            <div style={{ fontSize: 54 }}>{tile.emoji}</div>
            {tile.label && <div className="o-lbl" style={{ fontSize: 20 }}>{tile.label}</div>}
          </button>
        ))}
      </div>
      <div style={{ textAlign: 'center', marginTop: 16 }}>
        <Button size="sm" onClick={api.confirmCorrect} disabled={!done}>
          {t('copy.activity.g14Done', undefined, zh)}
        </Button>
      </div>
    </>
  );
}
