import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/tokens.css';
import './styles/app.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

/**
 * Service Worker 注册（仅生产构建，避免干扰开发 HMR）
 * 作用域与 base 一致：import.meta.env.BASE_URL + 'sw.js'（PRD 10.12）
 * 非打断式更新：新 SW 进入 waiting 后不自动接管（PRD 10.9，S24 提示后续阶段接入）
 */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch(() => {
        /* 注册失败不阻断应用（如隐私模式） */
      });
  });
}
