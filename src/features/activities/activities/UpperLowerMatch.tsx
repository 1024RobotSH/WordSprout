/**
 * G04 字母大小写配对 upper_lower_match（PRD 5.2.1 / 5.5）
 * 配置：pairs[{upper, lower}]
 * 交互：点击左侧大写再点右侧小写。
 * 点错不结束题目、不弹反馈层：错配对记录明细（不独立）并温和高亮回弹；
 * 全部配对完成后由「完成配对」确认 → 正确反馈层。
 */
import { useState } from 'react';
import { Button } from '@/components/ui';
import { t } from '@/services/copy';
import type { ActivityComponentProps } from '../ActivityRenderer';
import { shuffledLowerOrder, type LetterPair } from './upperLowerOrder';

type Pair = LetterPair;

export function UpperLowerMatch({ activity, api }: ActivityComponentProps) {
  const zh = api.zhAssist;
  const pairs = (activity.config.pairs as Pair[] | undefined) ?? [];
  const [lowerOrder] = useState<Pair[]>(() => shuffledLowerOrder(pairs));
  const [selected, setSelected] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [flashWrong, setFlashWrong] = useState<string | null>(null);

  const allDone = matched.size === pairs.length;

  const tapUpper = (upper: string) => {
    if (matched.has(upper)) return;
    setSelected(upper === selected ? null : upper);
  };

  const tapLower = (lower: string) => {
    if (!selected) return;
    const pair = pairs.find((p) => p.upper === selected);
    if (pair && pair.lower === lower) {
      const next = new Set(matched);
      next.add(pair.upper);
      setMatched(next);
      setSelected(null);
    } else {
      // 点错：记录明细（使判定不独立），温和回弹提示，不结束题目
      api.recordMistake(`${selected}→${lower}`);
      setFlashWrong(lower);
      setSelected(null);
      window.setTimeout(() => setFlashWrong(null), 500);
    }
  };

  return (
    <>
      <div className="prompt">{t('copy.activity.g04Prompt', undefined, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g04Sub', undefined, zh)}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto auto', justifyContent: 'center', columnGap: 120 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {pairs.map((p) => (
            <button
              key={p.upper}
              className={`letter-tile sm ${matched.has(p.upper) ? 'matched' : selected === p.upper ? 'sel' : ''}`}
              onClick={() => tapUpper(p.upper)}
            >
              {p.upper}
              {matched.has(p.upper) && <span className="lt-check">✓</span>}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {lowerOrder.map((p) => (
            <button
              key={p.lower}
              className={`letter-tile sm ${matched.has(p.upper) ? 'matched' : ''}`}
              style={flashWrong === p.lower ? { background: 'var(--gentle-error-bg)', border: '4px solid var(--gentle-error)' } : undefined}
              onClick={() => tapLower(p.lower)}
            >
              {p.lower}
            </button>
          ))}
        </div>
      </div>
      <div style={{ textAlign: 'center', marginTop: 18 }}>
        <Button size="sm" onClick={api.confirmCorrect} disabled={!allDone}>
          {t('copy.activity.g04Done', undefined, zh)}
        </Button>
      </div>
    </>
  );
}
