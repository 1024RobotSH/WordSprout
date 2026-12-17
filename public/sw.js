/* 芽语 WordSprout · Service Worker（PRD 10.9 / 10.12）
 *
 * - CACHE_VERSION 由构建注入：<package.json version>+<git SHA 前 7 位>
 * - 非打断式更新：新版本进入 waiting 后等待消息 SKIP_WAITING（由应用在休息时触发），
 *   不 skipWaiting 自动接管；激活时清理旧缓存
 * - 导航请求 network-first（离线回退 index.html，保证离线启动）
 * - 同源静态资源 cache-first（音频/图片/字体/JS/CSS，均带内容哈希）
 * - 作用域与 base（/<仓库名>/）一致；注册时使用 import.meta.env.BASE_URL + 'sw.js'
 */
const CACHE_NAME = 'wordsprout-__CACHE_VERSION__';
const SHELL = ['./', './index.html', './manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL))
      .catch(() => {
        /* 任一 shell 资源失败不阻塞安装 */
      }),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('wordsprout-') && k !== CACHE_NAME)
            .map((k) => caches.delete(k)),
        ),
      ),
  );
});

/* 应用确认“休息时更新”后发消息触发接管（PRD 10.9） */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches
            .open(CACHE_NAME)
            .then((c) => c.put('./index.html', copy))
            .catch(() => {});
          return res;
        })
        .catch(() => caches.match('./index.html')),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (hit) =>
        hit ||
        fetch(request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches
              .open(CACHE_NAME)
              .then((c) => c.put(request, copy))
              .catch(() => {});
          }
          return res;
        }),
    ),
  );
});
