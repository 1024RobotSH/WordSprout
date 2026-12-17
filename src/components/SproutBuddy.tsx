/**
 * 原创陪伴角色「小芽精灵」（UI 稿 sproutSVG，PRD 9.5.2）
 * 内联 SVG，非 Emoji，不随系统换肤；出场：启动页 / 首页 / 播放器 / 反馈层 / 奖励页。
 */
interface SproutBuddyProps {
  size?: number;
  className?: string;
}

export function SproutBuddy({ size = 96, className = '' }: SproutBuddyProps) {
  return (
    <svg
      className={`sprout-svg ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label="小芽精灵"
    >
      <ellipse cx="60" cy="109" rx="32" ry="6" fill="#173A2B" opacity=".12" />
      <path d="M58 50 C48 31 29 22 11 26 C13 45 32 57 58 55 Z" fill="#3F9A6D" />
      <path d="M62 50 C72 30 91 21 109 26 C105 47 86 57 62 55 Z" fill="#5CB88A" />
      <path d="M54 53 C50 41 45 34 38 30" stroke="#2A7350" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity=".55" />
      <path d="M66 53 C70 41 76 34 84 30" stroke="#2F7D57" strokeWidth="3.5" strokeLinecap="round" fill="none" opacity=".5" />
      <path
        d="M60 45 C84 45 100 65 100 85 C100 101 84 111 60 111 C36 111 20 101 20 85 C20 65 36 45 60 45 Z"
        fill="#FFF7E0"
        stroke="#B9E4CC"
        strokeWidth="4"
      />
      <circle cx="46" cy="81" r="6" fill="#173A2B" />
      <circle cx="74" cy="81" r="6" fill="#173A2B" />
      <circle cx="48" cy="78.5" r="2" fill="#fff" />
      <circle cx="76" cy="78.5" r="2" fill="#fff" />
      <ellipse cx="34" cy="93" rx="7" ry="4.5" fill="#F7C548" opacity=".6" />
      <ellipse cx="86" cy="93" rx="7" ry="4.5" fill="#F7C548" opacity=".6" />
      <path d="M52 93 Q60 101 68 93" stroke="#173A2B" strokeWidth="4.5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** 卡通漂浮装饰（不拦截点击、不参与布局，UI 稿 .fx） */
export function FloatFx({
  children,
  style,
  className = '',
}: {
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
}) {
  return (
    <div className={`fx ${className}`.trim()} style={style} aria-hidden="true">
      {children}
    </div>
  );
}
