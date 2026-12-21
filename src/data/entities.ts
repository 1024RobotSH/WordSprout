/**
 * 核心实体类型定义（PRD 10.4.1 开发基线）
 * 所有教学类枚举在代码中以常量联合类型定义，禁止自由字符串（PRD 4.2 规则 4）。
 * 所有可持久化实体必须带 id 与 updatedAt；按档案隔离的实体必须带 profileId（PRD 16.19/16.25）。
 * 时间字段统一使用设备本地时间的 ISO 8601 字符串（含时区偏移），跨天按本地自然日。
 */

/** 六项能力枚举（PRD 2.2） */
export type Skill = 'listening' | 'speaking' | 'phonological' | 'phonics' | 'reading' | 'languageUse';

/** 掌握等级（PRD 7.2） */
export type MasteryLevel = 'untouched' | 'learning' | 'emerging' | 'independent';

/** 作答结果（PRD 5.4.1） */
export type AttemptResult = 'correct' | 'incorrect' | 'skipped';

/** 活动难度（PRD 5.2.1） */
export type Difficulty = 1 | 2 | 3 | 4 | 5;

/** 英语口音（PRD 1.6 / 8.6） */
export type Accent = 'en-US' | 'en-GB';

/** 口语观察四级标记（PRD 8.6.1：愿意模仿 / 能说单词 / 能说短语 / 能独立表达） */
export type SpeakingLevel = 'imitate' | 'word' | 'phrase' | 'express';

/** 中文辅助显示范围（PRD 10.4.1 AppSettings） */
export type ZhAssist = 'off' | 'initial' | 'always';

/** 词汇类型（PRD 12.2） */
export type VocabularyType = 'decodable' | 'taught_sight_word' | 'story_word' | 'listening_only';

/** 活动 G 编号（PRD 5.2，G01–G23） */
export type GCode =
  | 'G01' | 'G02' | 'G03' | 'G04' | 'G05' | 'G06' | 'G07' | 'G08'
  | 'G09' | 'G10' | 'G11' | 'G12' | 'G13' | 'G14' | 'G15' | 'G16'
  | 'G17' | 'G18' | 'G19' | 'G20' | 'G21' | 'G22' | 'G23';

/** 活动 type 标识（PRD 5.2.1 映射表，课程 JSON 只能取下列值） */
export type ActivityType =
  | 'listen_choose_image' | 'look_choose_word' | 'sound_to_letter'
  | 'upper_lower_match' | 'rhyme_detective' | 'first_sound'
  | 'word_builder' | 'sound_boxes' | 'word_match' | 'look_speak'
  | 'listen_choose_scene' | 'word_hunt' | 'spot_difference'
  | 'story_sequence' | 'story_explorer' | 'match_clear' | 'sort_it'
  | 'word_hunt_plus' | 'shadow_match' | 'balloon_spell'
  | 'word_chain' | 'role_play' | 'letter_trace';

/** 主题分类 ID（PRD 3.2.1，C01–C28） */
export type CategoryId =
  | 'C01' | 'C02' | 'C03' | 'C04' | 'C05' | 'C06' | 'C07'
  | 'C08' | 'C09' | 'C10' | 'C11' | 'C12' | 'C13' | 'C14'
  | 'C15' | 'C16' | 'C17' | 'C18' | 'C19' | 'C20' | 'C21'
  | 'C22' | 'C23' | 'C24' | 'C25' | 'C26' | 'C27' | 'C28';

/** 知识点域（PRD 4.2） */
export type KnowledgeDomain = 'letter' | 'phonics' | 'word' | 'phonemic' | 'sentence' | 'story' | 'speak' | 'use';

/** 奖励类型与发放原因（PRD 8.5.1） */
export type RewardType = 'star' | 'badge';
export type RewardReason =
  | 'lesson_complete'
  | 'review_complete'
  | 'unit_complete'
  | 'speaking_log'
  | 'badge_award';

/** 备份记录（PRD 10.4.1 BackupMetadata） */
export interface BackupMetadata {
  id: string;
  createdAt: string;
  source: 'export' | 'restore';
  mode?: 'merge' | 'overwrite';
  schemaVersion: number;
  appVersion: string;
  profileCount: number;
  entityCounts: Record<string, number>;
  updatedAt: string;
}

/** 儿童档案（PRD 10.4.1 ChildProfile） */
export interface ChildProfile {
  id: string;
  nickname: string;
  avatar: string;
  createdAt: string;
  settingsRef: string;
  updatedAt: string;
}

/** 应用设置（PRD 10.4.1 AppSettings，按档案保存） */
export interface AppSettings {
  id: string;
  profileId: string;
  accent: Accent;
  volume: number;
  sfxEnabled: boolean;
  animationsEnabled: boolean;
  captionsEnabled: boolean;
  zhAssist: ZhAssist;
  dailyReminderEnabled: boolean;
  studyReminderMinutes: number;
  dailySoftLimitMinutes: number;
  highContrast: boolean;
  longerResponseTime: boolean;
  rewardAnimations: boolean;
  /** 听音重试时在目标图上显示文字标签（PRD 9.3.1 听觉辅助 / UI 稿 S22） */
  labelOnRetry: boolean;
  onboardingDone: boolean;
  /** 家长手动开放的单元（PRD 8.2.1 规则 4），开放记录写入本地设置 */
  openedUnits: string[];
  /** 家长手动开放的 Level（PRD 8.2.1 规则 4） */
  openedLevels: string[];
  updatedAt: string;
}

/** 词汇条目（PRD 12.2） */
export interface VocabularyItem {
  id: string;
  word: string;
  meaningZh: string;
  category: CategoryId;
  image: string;
  audio: string;
  emoji?: string;
  tags?: string[];
  phonemes?: string[];
  graphemes?: string[];
  decodableAt: string;
  vocabularyType: VocabularyType;
  accents: Accent[];
  reviewed: boolean;
}

/** 知识点（PRD 4.2 / 10.4.1） */
export interface KnowledgePoint {
  id: string;
  domain: KnowledgeDomain;
  skill: Skill;
  title: string;
  level: number;
  prerequisites: string[];
  checkpoint: boolean;
  refId?: string;
  updatedAt?: string;
}

/** 活动配置（PRD 5.2.1 ActivityDefinition） */
export interface ActivityDefinition {
  activityId: string;
  lessonId: string;
  gCode: GCode;
  type: ActivityType;
  difficulty: Difficulty;
  knowledgePointIds: string[];
  primarySkill: Skill;
  promptAudio?: string;
  promptText?: string;
  promptImage?: string;
  options?: string[];
  answer?: string;
  feedback: { correct: string; retry: string };
  hintSteps: string[];
  config: Record<string, unknown>;
}

/** 课程 / 单元 / 课（PRD 6.2 / 10.4.1；curriculum.json 单文件承载三者） */
export interface Course {
  id: string;
  version: string;
  title: string;
  levels: LevelSummary[];
  units: Unit[];
  lessons: Lesson[];
  releaseBatch: string;
  updatedAt?: string;
}

export interface LevelSummary {
  id: string;
  level: number;
  title: string;
  titleZh: string;
  emoji: string;
  unitCount: number;
  lessonCount: number;
  plannedWordCount: number;
  checkpointIds: string[];
  description: string;
}

export interface Unit {
  id: string;
  level: number;
  title: string;
  titleZh: string;
  order: number;
  lessonIds: string[];
  checkpointIds: string[];
  updatedAt?: string;
}

export interface Lesson {
  lessonId: string;
  title: string;
  level: number;
  unitId: string;
  order: number;
  estimatedMinutes: number;
  learningObjectives: string[];
  primarySkills: Skill[];
  secondarySkills: Skill[];
  prerequisites: string[];
  parentTip: string;
  teachingScript: string;
  vocabulary: string[];
  graphemes: string[];
  phonemes: string[];
  media: Record<string, string>;
  activities: ActivityDefinition[];
  answerFeedback: Record<string, string>;
  completionCriteria: { minActivitiesCompleted: number; allowRetry: boolean };
  reviewPlan: string;
  contentReview: {
    status: 'draft' | 'reviewed';
    reviewer: string | null;
    reviewedAt: string | null;
    version: string;
  };
}

/** 学习证据（PRD 10.4.1 SkillEvidence） */
export interface SkillEvidence {
  id: string;
  profileId: string;
  knowledgePointId: string;
  skill: Skill;
  activityType: GCode;
  lessonId: string;
  courseVersion: string;
  timestamp: string;
  independent: boolean;
  usedHint: boolean;
  result: AttemptResult;
  difficultyLevel: Difficulty;
  /** 口语观察标记等级（8.6.1：仅 skill=speaking 的证据携带；家长标记四级） */
  speakingLevel?: SpeakingLevel;
  updatedAt: string;
}

/** 掌握状态（PRD 10.4.1 MasteryState） */
export interface MasteryState {
  id: string;
  profileId: string;
  knowledgePointId: string;
  skill: Skill;
  level: MasteryLevel;
  evidenceIds: string[];
  lastReviewedAt: string | null;
  consecutiveCorrect: number;
  updatedAt: string;
}

/** 复习计划（PRD 10.4.1 ReviewSchedule；consecutiveCorrect 等为 7.5.1 调度状态） */
export interface ReviewSchedule {
  id: string;
  profileId: string;
  knowledgePointId: string;
  dueAt: string;
  intervalDays: number;
  difficultyLevel: Difficulty;
  lastActivityType: GCode | null;
  /** 连续独立正确次数（7.5.1：连续 3 次按增量延长间隔） */
  consecutiveCorrect: number;
  /** 最近一次活动时间（风险排序：距上次复查久者优先） */
  lastActivityAt: string | null;
  /** 历史错误次数（风险排序） */
  mistakeCount: number;
  updatedAt: string;
}

/** 活动作答（PRD 10.4.1 ActivityAttempt） */
export interface ActivityAttempt {
  id: string;
  profileId: string;
  activityId: string;
  lessonId: string;
  startedAt: string;
  endedAt: string | null;
  answers: AnswerRecord[];
  evidenceIds: string[];
  updatedAt: string;
}

/** 单题作答明细（PRD 5.4.1） */
export interface AnswerRecord {
  questionIndex: number;
  submitted: string;
  result: AttemptResult;
  hintStage: number;
  usedHint: boolean;
  answerReplays: number;
  elapsedMs: number;
}

/** 学习会话（PRD 10.4.1 LearningSession，活动级断点） */
export interface LearningSession {
  id: string;
  lessonId: string;
  courseVersion: string;
  profileId: string;
  startedAt: string;
  endedAt: string | null;
  completed: boolean;
  resumePoint: { activityIndex: number; step: string } | null;
  /** 按本地自然日累计的有效学习毫秒数（YYYY-MM-DD → ms），用于今日时长统计 */
  studyByDay?: Record<string, number>;
  updatedAt: string;
}

/** 奖励记录（PRD 8.5.1 / 10.4.1，按 reason + objectId + dateKey 去重） */
export interface RewardRecord {
  id: string;
  profileId: string;
  type: RewardType;
  reason: RewardReason;
  objectId: string;
  dateKey: string;
  awardedAt: string;
  updatedAt: string;
}
