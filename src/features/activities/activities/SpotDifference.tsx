/**
 * G13 找不同 spot_difference（PRD 5.2.1）
 * 配置：config.left[] / config.right[]（两幅图的 Emoji 元素，顺序对应）、
 * config.diffs[]（右图中与左图不同的元素下标）。
 * 交互：点右图中不同的元素，找齐全部不同 → 完成确认；点错记录明细并温和提示。
 * v1 以 Emoji 场景面板承接，正式场景图（12.6）到位后替换渲染即可。
 */
import { useState } from 'react';
import { Button } from '@/components/ui';
import { t } from '@/services/copy';
import { useToast } from '@/components/Toast';
import type { ActivityComponentProps } from '../ActivityRenderer';

export function SpotDifference({ activity, api }: ActivityComponentProps) {
  const { show } = useToast();
  const zh = api.zhAssist;
  const left = (activity.config.left as string[] | undefined) ?? [];
  const right = (activity.config.right as string[] | undefined) ?? [];
  const diffs = (activity.config.diffs as number[] | undefined) ?? [];
  const [found, setFound] = useState<number[]>([]);

  const allFound = diffs.length > 0 && diffs.every((d) => found.includes(d));

  const tapRight = (index: number) => {
    if (found.includes(index)) return;
    if (diffs.includes(index)) {
      setFound((prev) => [...prev, index]);
    } else {
      api.recordMistake(`g13:${index}`);
      show(t('copy.activity.g13Wrong', undefined, zh));
    }
  };

  const panelStyle = { display: 'flex', flexWrap: 'wrap' as const, gap: 10, justifyContent: 'center' };

  return (
    <>
      <div className="prompt">{t('copy.activity.g13Prompt', undefined, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g13Sub', undefined, zh)}</div>
      <div style={{ display: 'flex', gap: 18, justifyContent: 'center', margin: '8px 0 18px', flexWrap: 'wrap' }}>
        <div className="card" style={{ padding: 16, minWidth: 280, boxShadow: 'none' }}>
          <div style={panelStyle}>
            {left.map((em, i) => (
              <span key={`l-${i}`} style={{ fontSize: 44 }} aria-hidden="true">
                {em}
              </span>
            ))}
          </div>
        </div>
        <div className="card" style={{ padding: 16, minWidth: 280, boxShadow: 'none' }}>
          <div style={panelStyle}>
            {right.map((em, i) => (
              <button
                key={`r-${i}`}
                className={`opt g13-item ${found.includes(i) ? 'correct' : ''}`}
                style={{ minHeight: 0, width: 64, height: 64, borderRadius: 18, borderWidth: 3, padding: 0 }}
                onClick={() => tapRight(i)}
                aria-label={`right-${i}`}
              >
                <span style={{ fontSize: 38 }}>{em}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div style={{ textAlign: 'center' }}>
        <Button size="sm" onClick={api.confirmCorrect} disabled={!allFound}>
          {t('copy.activity.g13Done', undefined, zh)}
        </Button>
      </div>
    </>
  );
}
