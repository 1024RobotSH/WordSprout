/**
 * validate:content —— 内容校验门禁（PRD 12.8）
 * 校验词汇 / 知识点 / 课程 / 文案 / 音频脚本 / 图片清单的 Schema、唯一性与引用闭合。
 * 任一错误即退出码 1，构建失败；错误输出文件、路径与原因。
 *
 * 用法：node scripts/validate-content.mjs
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runContentValidation } from './contentValidation.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = join(root, 'src', 'data', 'curriculum');
const schemaDir = join(root, 'src', 'data', 'schemas');

const { errors, warnings } = runContentValidation(contentDir, schemaDir);

for (const w of warnings) {
  console.warn(`[warn] ${w}`);
}
if (errors.length > 0) {
  console.error(`[validate:content] ${errors.length} 个错误：`);
  for (const e of errors) {
    console.error(`  ✗ ${e.file} → ${e.path}: ${e.message}`);
  }
  process.exit(1);
}
console.log('[validate:content] 通过：词汇 / 知识点 / 课程 / 文案 / 音频脚本 / 图片清单 校验无错误');
