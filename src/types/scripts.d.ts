/** 供测试导入 Node 侧校验脚本（.mjs，无类型声明） */
declare module '*contentValidation.mjs' {
  export const TOTAL_WORD_COUNT: number;
  export const GCODE_TYPE_MAP: Readonly<Record<string, string>>;
  export function normalizeWordKey(word: string): string;
  export function isPluralVariant(a: string, b: string): boolean;
  export function findDuplicateWords(words: Array<{ id: string; word: string }>): Array<{ file: string; path: string; message: string }>;
  export function checkPrerequisiteIntegrity(points: Array<{ id: string; prerequisites: string[] }>): Array<{ file: string; path: string; message: string }>;
  export function validateCopy(copyData: Record<string, { en?: string; zh?: string; reviewed: boolean }>): Array<{ file: string; path: string; message: string }>;
  export function checkAudioPairing(audioRef: string, audioScripts: unknown[], path: string, launchAccents?: string[]): Array<{ file: string; path: string; message: string }>;
  export function validateAudioScripts(scripts: unknown[], launchAccents?: string[]): Array<{ file: string; path: string; message: string }>;
  export function runContentValidation(contentDir: string, schemaDir: string): { errors: Array<{ file: string; path: string; message: string }>; warnings: string[] };
}

declare module '*decodableValidation.mjs' {
  export const DECODING_GCODES: ReadonlySet<string>;
  export const NON_DECODABLE_TYPES: ReadonlySet<string>;
  export function taughtPhonicsKps(
    lesson: { prerequisites?: string[]; learningObjectives?: string[] },
    kpPrereqs?: Record<string, string[]>,
  ): Set<string>;
  export function lintDecodable(
    curriculum: {
      lessons?: Array<{
        lessonId: string;
        prerequisites?: string[];
        learningObjectives?: string[];
        vocabulary?: string[];
        activities?: Array<{ activityId: string; gCode: string; type: string; config?: Record<string, unknown>; answer?: string }>;
      }>;
    },
    wordIdToVocab: Record<string, { id: string; word: string; vocabularyType: string; decodableAt: string }>,
    kpIds?: Iterable<string>,
    kpPrereqs?: Record<string, string[]>,
  ): Array<{ file: string; path: string; message: string }>;
  export function decodableRatio(
    text: string,
    taughtKps: Iterable<string>,
    wordIdToVocab: Record<string, { id: string; word: string; vocabularyType: string; decodableAt: string }>,
    taughtSightWordIds?: Iterable<string>,
  ): { total: number; decodable: number; ratio: number; nonDecodable: string[] };
}
