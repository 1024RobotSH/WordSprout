/**
 * 界面文案服务（PRD 12.7 copy.json）
 * 界面代码不得硬编码文案；中文辅助按设置 zhAssist 控制（off 时显示英文）。
 * 首发 Phase 1 将 initial 与 always 按相同行为处理（儿童端以中文辅助 + 英文学习词为主，
 * 与 UI 稿一致）；Phase 4 内容评审时细化分级规则。
 */
import copyData from '@/data/copy.json';
import type { ZhAssist } from '@/data/entities';

export interface CopyEntry {
  en: string;
  zh: string;
  audioId?: string;
  reviewed: boolean;
}

const COPY = copyData as unknown as Record<string, CopyEntry>;

export type CopyKey = keyof typeof COPY;

/** 取文案：zhAssist=off 返回英文，否则返回中文；支持 {name} 占位符 */
export function t(key: CopyKey, vars?: Record<string, string | number>, zhAssist: ZhAssist = 'initial'): string {
  const entry = COPY[key];
  if (!entry) {
    console.warn(`[copy] missing key: ${key}`);
    return String(key);
  }
  let text = zhAssist === 'off' ? entry.en : entry.zh;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.split(`{${k}}`).join(String(v));
    }
  }
  return text;
}

/** 校验：所有文案必须 reviewed=true 才能进入发布构建（PRD 12.7；由 validate:content 调用） */
export function findUnreviewedCopy(): string[] {
  return Object.entries(COPY)
    .filter(([, entry]) => !entry.reviewed)
    .map(([key]) => key);
}
