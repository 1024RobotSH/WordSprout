/** 供测试导入 Node 侧校验脚本（.mjs，无类型声明） */
declare module '*contentValidation.mjs' {
  export const TOTAL_WORD_COUNT: number;
  export const GCODE_TYPE_MAP: Readonly<Record<string, string>>;
  export function normalizeWordKey(word: string): string;
  export function isPluralVariant(a: string, b: string): boolean;
  export function findDuplicateWords(words: Array<{ id: string; word: string }>): Array<{ file: string; path: string; message: string }>;
  export function checkPrerequisiteIntegrity(points: Array<{ id: string; prerequisites: string[] }>): Array<{ file: string; path: string; message: string }>;
  export function validateCopy(copyData: Record<string, { en?: string; zh?: string; reviewed: boolean }>): Array<{ file: string; path: string; message: string }>;
  export function checkAudioPairing(audioRef: string, audioScripts: unknown[], path: string): Array<{ file: string; path: string; message: string }>;
  export function runContentValidation(contentDir: string, schemaDir: string): { errors: Array<{ file: string; path: string; message: string }>; warnings: string[] };
}
