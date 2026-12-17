/**
 * 活动类型标识与配置规范（PRD 5.2.1 —— 活动引擎输入契约）
 * 教学类枚举以常量联合类型定义，禁止自由字符串（PRD 4.2 规则 4）。
 */
import type { ActivityType, GCode, Skill } from './entities';

export interface ActivityTypeMeta {
  gCode: GCode;
  type: ActivityType;
  nameZh: string;
  nameEn: string;
  /** 默认证据映射的主能力 */
  defaultSkill: Skill;
  /** 推荐阶段（展示用） */
  stages: string;
}

/** G01–G23 全量映射表（PRD 5.2.1） */
export const ACTIVITY_TYPES: readonly ActivityTypeMeta[] = [
  { gCode: 'G01', type: 'listen_choose_image', nameZh: '听音寻图', nameEn: 'Listen & Find', defaultSkill: 'listening', stages: 'L0–L5' },
  { gCode: 'G02', type: 'look_choose_word', nameZh: '看图选词', nameEn: 'Look & Choose', defaultSkill: 'reading', stages: 'L0–L5' },
  { gCode: 'G03', type: 'sound_to_letter', nameZh: '听音找字母', nameEn: 'Sound Detective', defaultSkill: 'phonics', stages: 'L1–L3' },
  { gCode: 'G04', type: 'upper_lower_match', nameZh: '字母配对', nameEn: 'Letter Match', defaultSkill: 'phonics', stages: 'L1' },
  { gCode: 'G05', type: 'rhyme_detective', nameZh: '押韵小侦探', nameEn: 'Rhyme Detective', defaultSkill: 'phonological', stages: 'L0–L2' },
  { gCode: 'G06', type: 'first_sound', nameZh: '开头音侦探', nameEn: 'First Sound', defaultSkill: 'phonological', stages: 'L1–L2' },
  { gCode: 'G07', type: 'word_builder', nameZh: '字母拼词', nameEn: 'Word Builder', defaultSkill: 'phonics', stages: 'L2–L4' },
  { gCode: 'G08', type: 'sound_boxes', nameZh: '声音拆分', nameEn: 'Sound Boxes', defaultSkill: 'phonological', stages: 'L2–L4' },
  { gCode: 'G09', type: 'word_match', nameZh: '单词配对', nameEn: 'Word Match', defaultSkill: 'reading', stages: 'L0–L4' },
  { gCode: 'G10', type: 'look_speak', nameZh: '看图说话', nameEn: 'Look & Speak', defaultSkill: 'speaking', stages: 'L0–L5' },
  { gCode: 'G11', type: 'listen_choose_scene', nameZh: '听句选场景', nameEn: 'Listen to the Sentence', defaultSkill: 'listening', stages: 'L1–L5' },
  { gCode: 'G12', type: 'word_hunt', nameZh: '单词寻宝', nameEn: 'Word Hunt', defaultSkill: 'listening', stages: 'L0–L4' },
  { gCode: 'G13', type: 'spot_difference', nameZh: '找不同', nameEn: 'Spot the Difference', defaultSkill: 'listening', stages: 'L1–L5' },
  { gCode: 'G14', type: 'story_sequence', nameZh: '故事排序', nameEn: 'Story Sequence', defaultSkill: 'reading', stages: 'L3–L5' },
  { gCode: 'G15', type: 'story_explorer', nameZh: '绘本互动阅读', nameEn: 'Story Explorer', defaultSkill: 'reading', stages: 'L4–L5' },
  { gCode: 'G16', type: 'match_clear', nameZh: '单词消消乐', nameEn: 'Match & Clear', defaultSkill: 'reading', stages: '扩展' },
  { gCode: 'G17', type: 'sort_it', nameZh: '分类小达人', nameEn: 'Sort It', defaultSkill: 'reading', stages: '扩展' },
  { gCode: 'G18', type: 'word_hunt_plus', nameZh: '单词寻宝进阶', nameEn: 'Word Hunt+', defaultSkill: 'listening', stages: '扩展' },
  { gCode: 'G19', type: 'shadow_match', nameZh: '神奇影子', nameEn: 'Shadow Match', defaultSkill: 'listening', stages: '扩展' },
  { gCode: 'G20', type: 'balloon_spell', nameZh: '字母气球', nameEn: 'Pop & Spell', defaultSkill: 'phonics', stages: '扩展' },
  { gCode: 'G21', type: 'word_chain', nameZh: '单词接龙', nameEn: 'Word Chain', defaultSkill: 'phonological', stages: '扩展' },
  { gCode: 'G22', type: 'role_play', nameZh: '情景角色扮演', nameEn: 'Role Play', defaultSkill: 'speaking', stages: '扩展' },
  { gCode: 'G23', type: 'letter_trace', nameZh: '字母描画', nameEn: 'Letter Trace', defaultSkill: 'phonics', stages: 'L1–L2' },
] as const;

/** gCode → type 标识（校验课程 JSON 的 gCode/type 映射必须一致） */
export const GCODE_TO_TYPE: Readonly<Record<GCode, ActivityType>> = Object.freeze(
  Object.fromEntries(ACTIVITY_TYPES.map((a) => [a.gCode, a.type])) as Record<GCode, ActivityType>,
);

/** 儿童端展示标签（活动路径预览等） */
export const ACTIVITY_TYPE_LABELS: Readonly<Record<GCode, string>> = Object.freeze(
  Object.fromEntries(ACTIVITY_TYPES.map((a) => [a.gCode, a.nameZh])) as Record<GCode, string>,
);

export function gCodeOfType(type: ActivityType): GCode {
  const hit = ACTIVITY_TYPES.find((a) => a.type === type);
  if (!hit) throw new Error(`unknown activity type: ${type}`);
  return hit.gCode;
}

export function metaOfGCode(gCode: GCode): ActivityTypeMeta {
  const hit = ACTIVITY_TYPES.find((a) => a.gCode === gCode);
  if (!hit) throw new Error(`unknown gCode: ${gCode}`);
  return hit;
}
