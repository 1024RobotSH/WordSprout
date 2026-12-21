import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const pkg = JSON.parse(readFileSync(new URL('package.json', import.meta.url), 'utf8')) as {
  version: string;
};

let gitSha = 'dev';
try {
  // stdio: pipe 吞掉 stderr（仓库尚无提交时 git 会打印 fatal，属预期）
  gitSha = execSync('git rev-parse --short HEAD', { cwd: rootDir, stdio: 'pipe' }).toString().trim();
} catch {
  /* 非 git 环境（如未初始化仓库）时使用 dev 占位 */
}

/**
 * 构建时注入 Service Worker 缓存版本：
 * CACHE_VERSION = <package.json version>+<git SHA 前 7 位>（PRD 10.12）
 */
function injectServiceWorkerVersion() {
  return {
    name: 'wordsprout:inject-sw-version',
    apply: 'build' as const,
    writeBundle() {
      const swPath = new URL('dist/sw.js', import.meta.url);
      const content = readFileSync(swPath, 'utf8').replace(
        '__CACHE_VERSION__',
        `${pkg.version}+${gitSha}`,
      );
      writeFileSync(swPath, content);
    },
  };
}

export default defineConfig({
  // GitHub Pages 项目站点子路径（PRD 10.12）：可由 VITE_BASE 覆盖
  base: process.env.VITE_BASE ?? '/WordSprout/',
  plugins: [react(), injectServiceWorkerVersion()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setup.ts'],
  },
});
