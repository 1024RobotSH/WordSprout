/**
 * 口语观察记录（PRD 8.6.1 —— 家长标记闭环，V1 不录音不自动评分）
 * - 每次标记生成一条 SkillEvidence（skill=speaking、activityType=G10、携带 speakingLevel）
 * - 口语掌握不参与 7.2.1 自动判据，由 computeSpeakingMastery 按最新标记映射
 * - 不建 ReviewSchedule、不占每日复习上限；最近标记满 7 天后家长中心显示轻提示
 * - 奖励：speaking_log +1⭐（每课程每天最多 1 次，8.5.1 去重）
 * - 隐私：不录音、不上传，仅保存家长选择的等级枚举与时间
 */
import type { SkillEvidence, SpeakingLevel } from '@/data/entities';
import { course } from '@/services/courseData';
import { db } from '@/services/storage/db';
import { recomputeMastery } from '@/services/progress/masteryService';
import { awardStar } from '@/services/progress/rewards';
import type { Lesson } from '@/data/entities';

const nowIso = () => new Date().toISOString();

/** 含口语环节（kp:speak.* 目标）的课程 */
export function speakingLessons(): Lesson[] {
  return course.lessons.filter((l) => l.learningObjectives.some((kp) => kp.startsWith('kp:speak.')));
}

/** 课程的口语知识点 ID（首个 kp:speak.* 目标） */
export function speakingKpOf(lesson: Lesson): string | null {
  return lesson.learningObjectives.find((kp) => kp.startsWith('kp:speak.')) ?? null;
}

export const SPEAKING_LEVEL_LABELS: Record<SpeakingLevel, { en: string; zh: string }> = {
  imitate: { en: 'Willing to imitate', zh: '愿意模仿' },
  word: { en: 'Can say the word', zh: '能说单词' },
  phrase: { en: 'Can say a phrase', zh: '能说短语' },
  express: { en: 'Speaks on their own', zh: '能独立表达' },
};

/** 提交口语标记（修改 = 删除旧标记后重新提交；每次提交生成一条证据） */
export async function writeSpeakingMark(
  profileId: string,
  lessonId: string,
  knowledgePointId: string,
  level: SpeakingLevel,
  now: Date = new Date(),
): Promise<SkillEvidence> {
  const evidence: SkillEvidence = {
    id: `ev_speak_${profileId}_${lessonId}_${now.getTime()}`,
    profileId,
    knowledgePointId,
    skill: 'speaking',
    activityType: 'G10',
    lessonId,
    courseVersion: course.version,
    timestamp: nowIso(),
    // 8.6.1：愿意模仿 / 能说单词 → 不独立；能说短语 / 能独立表达 → 独立
    independent: level === 'phrase' || level === 'express',
    usedHint: false,
    result: 'correct',
    difficultyLevel: 1,
    speakingLevel: level,
    updatedAt: nowIso(),
  };

  // 每课程每天最多 1 次（8.5.1 去重：reason + lessonId + dateKey）
  const existingRewards = await db.rewards.where('profileId').equals(profileId).toArray();
  const reward = awardStar({ profileId, reason: 'speaking_log', objectId: lessonId, now, existing: existingRewards });

  await db.transaction('rw', [db.evidence, db.rewards], async () => {
    await db.evidence.add(evidence);
    if (reward) await db.rewards.add(reward);
  });
  await recomputeMastery(profileId, knowledgePointId, 'speaking');
  return evidence;
}

/** 某课程已有的口语标记（最新在前） */
export async function speakingMarksOf(profileId: string, lessonId: string): Promise<SkillEvidence[]> {
  const rows = await db.evidence
    .where('profileId')
    .equals(profileId)
    .and((e) => e.lessonId === lessonId && e.skill === 'speaking')
    .toArray();
  return rows.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

/** 删除口语标记（8.6.1：删除须二次确认；修改后重算等级；星星记录保留——奖励只记录努力） */
export async function deleteSpeakingMark(profileId: string, evidenceId: string): Promise<void> {
  const row = await db.evidence.get(evidenceId);
  if (!row || row.profileId !== profileId || row.skill !== 'speaking') return;
  await db.evidence.delete(evidenceId);
  await recomputeMastery(profileId, row.knowledgePointId, 'speaking');
}

const DAY_MS = 24 * 3_600_000;

/** 满 7 天未复查的口语知识点数（7.6 规则 5 / 8.6.1 轻提示，不占复习上限） */
export async function speakingNudgeCount(profileId: string, now: Date = new Date()): Promise<number> {
  const rows = await db.evidence
    .where('profileId')
    .equals(profileId)
    .and((e) => e.skill === 'speaking')
    .toArray();
  const latestByKp = new Map<string, string>();
  for (const e of rows) {
    const cur = latestByKp.get(e.knowledgePointId);
    if (!cur || e.timestamp > cur) latestByKp.set(e.knowledgePointId, e.timestamp);
  }
  let count = 0;
  for (const ts of latestByKp.values()) {
    if (now.getTime() - Date.parse(ts) >= 7 * DAY_MS) count++;
  }
  return count;
}
