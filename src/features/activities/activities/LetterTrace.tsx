/**
 * G23 字母描画 letter_trace（PRD 5.2.1 补充活动 / 3.3：描画可并行、不强制大量屏幕书写）
 * 配置：config.letter（如 "S"）——以大写字母描画（Andika 描边字作灰底引导）。
 * 交互：手指沿灰字描画（canvas 绘制轨迹）；清空重描；「描好啦」完成（练习性质，
 * 不判对错，PRD 3.3）。
 */
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui';
import { t } from '@/services/copy';
import type { ActivityComponentProps } from '../ActivityRenderer';

const CANVAS_W = 300;
const CANVAS_H = 300;

export function LetterTrace({ activity, api }: ActivityComponentProps) {
  const zh = api.zhAssist;
  const letter = String(activity.config.letter ?? 'A');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'var(--green-500, #4C9A6E)';
  }, []);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    const p = pos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const p = pos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    setHasStroke(true);
  };

  const up = () => {
    drawingRef.current = false;
  };

  const clear = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    setHasStroke(false);
  };

  return (
    <>
      <div className="prompt">{t('copy.activity.g23Prompt', { letter }, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g23Sub', undefined, zh)}</div>
      <div style={{ position: 'relative', width: CANVAS_W, height: CANVAS_H, margin: '0 auto 14px' }}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 220,
            fontWeight: 700,
            color: 'transparent',
            WebkitTextStroke: '3px var(--ink-200)',
            fontFamily: 'Andika, sans-serif',
            pointerEvents: 'none',
            userSelect: 'none',
          }}
          aria-hidden="true"
        >
          {letter}
        </div>
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          style={{ position: 'absolute', inset: 0, touchAction: 'none', width: CANVAS_W, height: CANVAS_H }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerLeave={up}
          aria-label={t('copy.activity.g23Prompt', { letter }, zh)}
        />
      </div>
      <div style={{ display: 'flex', gap: 14, justifyContent: 'center' }}>
        <Button variant="ghost" size="sm" onClick={clear} disabled={!hasStroke}>
          {t('copy.activity.g23Clear', undefined, zh)}
        </Button>
        <Button size="sm" onClick={api.confirmCorrect}>
          {t('copy.activity.g23Done', undefined, zh)}
        </Button>
      </div>
    </>
  );
}
