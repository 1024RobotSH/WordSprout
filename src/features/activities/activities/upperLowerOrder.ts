export interface LetterPair {
  upper: string;
  lower: string;
}

/** 洗牌：打乱右侧小写顺序，避免与左侧大写一一对齐 */
function shufflePairs<T extends LetterPair>(pairs: T[]): T[] {
  const out = [...pairs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 生成右侧小写顺序：保证至少有一个位置与左侧不同，不会出现一一对应 */
export function shuffledLowerOrder<T extends LetterPair>(pairs: T[]): T[] {
  if (pairs.length <= 1) return [...pairs];
  for (let attempt = 0; attempt < 8; attempt++) {
    const next = shufflePairs(pairs);
    if (next.some((p, i) => p.lower !== pairs[i].lower)) return next;
  }
  return [...pairs.slice(1), pairs[0]];
}
