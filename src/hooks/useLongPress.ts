/**
 * 长按手势（家长入口：长按 2 秒，PRD 8.6 / UI 稿 S02）
 * 移动/松开即取消，避免误触。
 */
import { useCallback, useEffect, useRef } from 'react';

export function useLongPress(onLongPress: () => void, ms = 2000) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callbackRef = useRef(onLongPress);
  callbackRef.current = onLongPress;

  const start = useCallback(() => {
    timerRef.current = setTimeout(() => callbackRef.current(), ms);
  }, [ms]);

  const cancel = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => cancel, [cancel]);

  return {
    onPointerDown: start,
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onContextMenu: (e: React.MouseEvent) => {
      // 桌面调试：右键菜单不触发系统菜单
      e.preventDefault();
    },
  };
}
