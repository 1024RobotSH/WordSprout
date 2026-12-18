/**
 * 学习证据写入（PRD 4.1 / 5.4.1 / 10.4.1）
 * - 每题只生成 1 条 SkillEvidence（本阶段题目与活动的 knowledgePointIds[0] 对应；
 *   每题级知识点映射随课程扩充分批完善）
 * - 证据在题目结束时落盘：首次提交即正确 / 经提示或重试后答对 / 跳过退出
 * - 同一次活动写一条 ActivityAttempt（保留每次提交明细）
 */
import type { ActivityDefinition, ActivityAttempt, AnswerRecord, SkillEvidence } from '@/data/entities';
import { course } from '@/services/courseData';
import { db } from '@/services/storage/db';

const nowIso = () => new Date().toISOString();

export interface EvidenceWriteInput {
  profileId: string;
  activity: ActivityDefinition;
  answers: AnswerRecord[];
  evaluation: { result: 'correct' | 'incorrect' | 'skipped'; independent: boolean; usedHint: boolean };
  startedAt: string;
}

export async function writeActivityEvidence(input: EvidenceWriteInput): Promise<{
  evidenceId: string;
  attemptId: string;
}> {
  const knowledgePointId = input.activity.knowledgePointIds[0];
  if (!knowledgePointId) {
    throw new Error(`activity ${input.activity.activityId} has no knowledgePointIds`);
  }

  const evidence: SkillEvidence = {
    id: `ev_${input.profileId}_${input.activity.activityId}_${Date.now()}`,
    profileId: input.profileId,
    knowledgePointId,
    skill: input.activity.primarySkill,
    activityType: input.activity.gCode,
    lessonId: input.activity.lessonId,
    courseVersion: course.version,
    timestamp: nowIso(),
    independent: input.evaluation.independent,
    usedHint: input.evaluation.usedHint,
    result: input.evaluation.result,
    difficultyLevel: input.activity.difficulty,
    updatedAt: nowIso(),
  };

  const attempt: ActivityAttempt = {
    id: `att_${input.profileId}_${input.activity.activityId}_${Date.now()}`,
    profileId: input.profileId,
    activityId: input.activity.activityId,
    lessonId: input.activity.lessonId,
    startedAt: input.startedAt,
    endedAt: nowIso(),
    answers: input.answers,
    evidenceIds: [evidence.id],
    updatedAt: nowIso(),
  };

  await db.transaction('rw', [db.evidence, db.attempts], async () => {
    await db.evidence.add(evidence);
    await db.attempts.add(attempt);
  });

  return { evidenceId: evidence.id, attemptId: attempt.id };
}

/** 查询某档案某课已完成的活动 ID 集合（完成判定与断点恢复用） */
export async function completedActivityIds(profileId: string, lessonId: string): Promise<Set<string>> {
  const attempts = await db.attempts.where('profileId').equals(profileId).and((a) => a.lessonId === lessonId).toArray();
  return new Set(attempts.map((a) => a.activityId));
}
