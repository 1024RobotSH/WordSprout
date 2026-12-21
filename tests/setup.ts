/**
 * Vitest 全局 setup：为 jsdom 提供最小 canvas 2D context 模拟，
 * 避免字母描画（G23）测试输出 "Not implemented: HTMLCanvasElement's getContext()" 警告。
 */
if (typeof HTMLCanvasElement !== 'undefined') {
  const ctx = new Proxy(
    { canvas: null as unknown as HTMLCanvasElement },
    {
      get(target, prop) {
        if (prop in target) return (target as Record<PropertyKey, unknown>)[prop];
        if (prop === 'getImageData') {
          return () => ({ data: new Uint8ClampedArray(4) });
        }
        return () => undefined;
      },
      set() {
        return true;
      },
    },
  );
  HTMLCanvasElement.prototype.getContext = (() => ctx) as unknown as HTMLCanvasElement['getContext'];
}
