/**
 * Service Worker 注册与更新检测（PRD 10.9 / 10.12）
 * 非打断式更新：新版本进入 waiting 后不自动接管，界面提示“发现新版本，休息时更新”；
 * 用户确认后发送 SKIP_WAITING 消息并刷新（S24）。学习进度与离线资源不受影响。
 */
import { useEffect, useState } from 'react';

type SwUpdateState = 'unsupported' | 'none' | 'available' | 'activated';

let registrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;
const updateListeners = new Set<(state: SwUpdateState) => void>();
let updateState: SwUpdateState = 'none';

function notify(state: SwUpdateState) {
  updateState = state;
  for (const l of updateListeners) l(state);
}

/** 注册 SW（仅生产构建）；同一页面生命周期内只注册一次 */
export function ensureServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (registrationPromise) return registrationPromise;
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
    updateState = 'unsupported';
    return Promise.resolve(null);
  }
  registrationPromise = navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`)
    .then((reg) => {
      // 已存在等待接管的新版本
      if (reg.waiting) notify('available');
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) {
            notify('available');
          }
        });
      });
      // 页面刷新接管完成后提示
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (updateState === 'available') notify('activated');
      });
      void reg.update();
      return reg;
    })
    .catch(() => {
      /* 注册失败不阻断应用（如隐私模式） */
      return null;
    });
  return registrationPromise;
}

/** 用户确认“现在更新”：触发接管并刷新（非打断流程的收尾） */
export async function activateUpdate(): Promise<void> {
  const reg = await ensureServiceWorker();
  if (!reg?.waiting) return;
  reg.waiting.postMessage({ type: 'SKIP_WAITING' });
}

/** React hook：订阅更新状态（S24 离线资源页使用） */
export function useSwUpdateState(): SwUpdateState {
  const [state, setState] = useState<SwUpdateState>(updateState);
  useEffect(() => {
    const listener = (s: SwUpdateState) => setState(s);
    updateListeners.add(listener);
    void ensureServiceWorker();
    return () => {
      updateListeners.delete(listener);
    };
  }, []);
  return state;
}
