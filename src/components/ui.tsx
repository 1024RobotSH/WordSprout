/**
 * 基础 UI 组件（UI 稿设计令牌实现）：
 * Button / Chip / Tag / Switch / SegMini / PillProgress / PicFrame / ParentTip / Modal
 */
import type { CSSProperties, ReactNode } from 'react';
import { resolveImageSrc } from '@/services/imageAssets';

/* ---------- Button（主按钮高 ≥72px，胶囊圆角，按压位移） ---------- */
type ButtonVariant = 'primary' | 'blue' | 'orange' | 'ghost' | 'danger' | 'danger-ghost';

export function Button({
  children,
  onClick,
  variant = 'primary',
  size = 'lg',
  block = false,
  disabled = false,
  className = '',
  style,
  ariaLabel,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: ButtonVariant;
  size?: 'lg' | 'sm';
  block?: boolean;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
}) {
  const cls = [
    'btn',
    variant === 'primary' ? '' : variant,
    size === 'sm' ? 'sm' : '',
    block ? 'block' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <button className={cls} onClick={onClick} disabled={disabled} style={style} aria-label={ariaLabel}>
      {children}
    </button>
  );
}

/* ---------- Chip / Tag ---------- */
export function Chip({
  children,
  color,
  className = '',
}: {
  children: ReactNode;
  color?: 'green' | 'blue' | 'orange';
  className?: string;
}) {
  const cls = ['chip', color, className].filter(Boolean).join(' ');
  return <span className={cls}>{children}</span>;
}

export function Tag({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <span className="tag" style={style}>
      {children}
    </span>
  );
}

/* ---------- 开关（UI 稿 .switch） ---------- */
export function Switch({ checked, onChange, ariaLabel }: { checked: boolean; onChange: (v: boolean) => void; ariaLabel?: string }) {
  return (
    <button
      className={`switch ${checked ? 'on' : ''}`}
      onClick={() => onChange(!checked)}
      aria-pressed={checked}
      aria-label={ariaLabel}
      type="button"
    >
      <i />
    </button>
  );
}

/* ---------- 分段选择（UI 稿 .segmini） ---------- */
export function SegMini<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="segmini" role="group">
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? 'on' : ''} disabled={o.disabled} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- 步骤进度（UI 稿 .pill-progress） ---------- */
export function PillProgress({ total, current }: { total: number; current: number }) {
  return (
    <div className="pill-progress" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < current ? 'on' : i === current ? 'cur' : ''} />
      ))}
    </div>
  );
}

/* ---------- 词图插画框（原型 Emoji 占位，正式版 512×512 透明 PNG） ---------- */
export function PicFrame({ emoji, imageId, className = '' }: { emoji: string; imageId?: string | null; className?: string }) {
  const src = resolveImageSrc(imageId);
  return (
    <div className={`pic-frame ${className}`.trim()}>
      {src ? (
        <img src={src} alt="" aria-hidden="true" />
      ) : (
        <span role="img" aria-hidden="true">
          {emoji}
        </span>
      )}
    </div>
  );
}

/* ---------- 亲子陪学卡（PRD 8.7 / UI 稿 .parent-tip） ---------- */
export function ParentTip({ text, mini = false, label }: { text: string; mini?: boolean; label?: string }) {
  return (
    <div className={`parent-tip ${mini ? 'mini' : ''}`.trim()}>
      <div className="pt-ic">🌱</div>
      <div>
        <div className="pt-t">{label ?? '给家长的小提示'}</div>
        <div className="pt-d">{text}</div>
      </div>
    </div>
  );
}

/* ---------- 弹窗（UI 稿 .modal；danger 样式对应 S49） ---------- */
export function Modal({
  children,
  danger = false,
  onClose,
  ariaLabel,
}: {
  children: ReactNode;
  danger?: boolean;
  onClose?: () => void;
  ariaLabel?: string;
}) {
  return (
    <div className="modal-veil" onClick={onClose}>
      <div
        className={`modal ${danger ? 'danger' : ''}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
      >
        {children}
      </div>
    </div>
  );
}
