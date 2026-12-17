/**
 * 家长验证门算术题生成（PRD 9.2 家长验证门 / UI 稿 S17）
 * 两位数进位加法 / 退位减法，随机换题；家长可轻松心算、儿童难以误入。
 * 纯函数 + 可注入随机源，可单元测试。
 */

export interface GateQuestion {
  text: string;
  answer: number;
}

/** 进位加法：a,b ∈ [11,89]，个位之和 ≥10，结果 ≤ 99 */
export function generateCarryAddition(rng: () => number = Math.random): GateQuestion {
  // 防御：随机源退化（如恒定值）时最多重试 1000 次后回退到确定题，避免死循环
  for (let attempt = 0; attempt < 1000; attempt++) {
    const a = 11 + Math.floor(rng() * 79); // 11..89
    const b = 11 + Math.floor(rng() * 79); // 11..89
    if (a + b <= 99 && (a % 10) + (b % 10) >= 10) {
      return { text: `${a} + ${b}`, answer: a + b };
    }
  }
  return { text: '29 + 38', answer: 67 };
}

/** 退位减法：a ∈ [20,99]，b ∈ [11,99]，个位需要借位，差为两位数 */
export function generateBorrowSubtraction(rng: () => number = Math.random): GateQuestion {
  for (let attempt = 0; attempt < 1000; attempt++) {
    const a = 20 + Math.floor(rng() * 80); // 20..99
    const b = 11 + Math.floor(rng() * 89); // 11..99
    if (a > b && a % 10 < b % 10 && a - b >= 10) {
      return { text: `${a} − ${b}`, answer: a - b };
    }
  }
  return { text: '83 − 47', answer: 36 };
}

/** 随机生成一道题（加法/减法各半） */
export function generateGateQuestion(rng: () => number = Math.random): GateQuestion {
  return rng() < 0.5 ? generateCarryAddition(rng) : generateBorrowSubtraction(rng);
}

/** 校验：题目必须为两位数运算、答案在 0–99、满足进位/退位性质（防御性检查） */
export function isValidGateQuestion(q: GateQuestion): boolean {
  const m = q.text.match(/^(\d{2}) (\+|−) (\d{2})$/);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[3]);
  const op = m[2];
  if (op === '+') {
    return a + b === q.answer && a + b <= 99 && (a % 10) + (b % 10) >= 10;
  }
  return a - b === q.answer && a - b >= 10 && a % 10 < b % 10;
}
