/**
 * lint:decodable —— 拼读合规校验门禁（PRD 12.8 / 验收 A15）
 * 检查每节课/每道拼读题的单词是否符合该课已学规则；
 * 未学规则词不得作为拼读题答案；拼读课课内词汇受控。任一错误即退出码 1，构建失败。
 *
 * 用法：node scripts/lint-decodable.mjs
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintDecodable } from './decodableValidation.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const curriculum = JSON.parse(readFileSync(join(root, 'src/data/curriculum/curriculum.json'), 'utf8'));
const vocabulary = JSON.parse(readFileSync(join(root, 'src/data/curriculum/vocabulary.json'), 'utf8'));
const knowledgePoints = JSON.parse(readFileSync(join(root, 'src/data/curriculum/knowledge-points.json'), 'utf8'));
const wordIdToVocab = Object.fromEntries(vocabulary.words.map((w) => [w.id, w]));
const kpIds = knowledgePoints.points.map((p) => p.id);
const kpPrereqs = Object.fromEntries(knowledgePoints.points.map((p) => [p.id, p.prerequisites ?? []]));

const errors = lintDecodable(curriculum, wordIdToVocab, kpIds, kpPrereqs);
if (errors.length > 0) {
  console.error(`[lint:decodable] ${errors.length} 个错误：`);
  for (const e of errors) {
    console.error(`  ✗ ${e.file} → ${e.path}: ${e.message}`);
  }
  process.exit(1);
}
console.log('[lint:decodable] 通过：拼读题均在已学拼读规则范围内');
