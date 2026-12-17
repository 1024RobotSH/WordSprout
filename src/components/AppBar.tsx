/**
 * 页面顶栏（UI 稿 .appbar：返回首页按钮 ‹ + 标题 + 右侧扩展区）
 * 顶部系统状态栏由 iPadOS 渲染，仅保留 safe-area-inset-top。
 */
import { useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';

interface AppBarProps {
  title: string;
  right?: ReactNode;
  /** 返回行为：默认回上一页；无历史时回首页 */
  backToHome?: boolean;
  /** 自定义返回（页面内层级导航，如地图 Level→Unit→Lesson） */
  onBack?: () => void;
}

export function AppBar({ title, right, backToHome = false, onBack }: AppBarProps) {
  const navigate = useNavigate();
  const canGoBack = typeof window !== 'undefined' && (window.history.state?.idx ?? 0) > 0;

  const defaultBack = () => {
    if (backToHome || !canGoBack) navigate('/home');
    else navigate(-1);
  };

  return (
    <div className="appbar safe-top">
      <button className="audio-mini" onClick={onBack ?? defaultBack} aria-label="返回">
        ‹
      </button>
      <div className="title">{title}</div>
      <div className="grow" />
      {right}
    </div>
  );
}
