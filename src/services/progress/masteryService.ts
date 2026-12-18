/**
 * 掌握状态服务（PRD 7.2.1 / 4.2）
 * - 证据写入后调用 recomputeMastery 重算 (profileId, knowledgePointId, skill) 的 MasteryState
 * - 口语证据（skill=speaking）走 computeSpeakingMastery（8.6.1 家长标记映射，不参与自动判据）
 * - 判定逻辑为纯函数（computeMastery.ts），本文件只负责读写与编排
 */
import type { MasteryLevel, MasteryState, Skill } from '@/data/entities';
import { computeMastery, computeSpeakingMastery, type MasteryEvidence } from './computeMastery';
import { db } from '@/services/storage/db';

const nowIso = () => new Date().toISOString();

/** 读取并重算某知识点+能力的掌握状态（写库） */
export async function recomputeMastery(profileId: string, knowledgePointId: string, skill: Skill): Promise<MasteryLevel> {
  const rows = await db.evidence
    .where('profileId')
    .equals(profileId)
    .and((e) => e.knowledgePointId === knowledgePointId && e.skill === skill)
    .toArray();
  const level = recomputeMasteryFromEvidence(rows);
  await db.mastery.put({
    id: `m_${profileId}_${knowledgePointId}_${skill}`,
    profileId,
    knowledgePointId,
    skill,
    level,
    evidenceIds: rows.map((e) => e.id),
    lastReviewedAt: rows.length > 0 ? rows[rows.length - 1].timestamp : null,
    consecutiveCorrect: 0,
    updatedAt: nowIso(),
  });
  return level;
}

/** 证据行（含 skill 与口语等级，供分支判定） */
export interface EvidenceRow extends MasteryEvidence {
  id?: string;
  skill?: Skill;
  speakingLevel?: import('@/data/entities').SpeakingLevel;
}

/** 纯计算部分（供单测与备份合并后的重算复用）：证据 → 等级 */
export function recomputeMasteryFromEvidence(rows: readonly EvidenceRow[]): MasteryLevel {
  const speaking = rows.some((e) => e.skill === 'speaking');
  if (speaking) {
    return computeSpeakingMastery(rows);
  }
  return computeMastery(rows);
}

/** 批量重算某档案的全部掌握状态（备份恢复后使用，11.2.1：掌握以证据重算为准） */
export async function recomputeAllMastery(profileId: string): Promise<void> {
  const rows = await db.evidence.where('profileId').equals(profileId).toArray();
  const groups = new Map<string, EvidenceRow[]>();
  for (const e of rows) {
    const key = `${e.knowledgePointId}|${e.skill}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)?.push(e);
  }
  const states: MasteryState[] = [];
  for (const [key, evs] of groups) {
    const [knowledgePointId, skill] = key.split('|') as [string, Skill];
    const level = recomputeMasteryFromEvidence(evs);
    const sorted = evs.slice().sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
    states.push({
      id: `m_${profileId}_${knowledgePointId}_${skill}`,
      profileId,
      knowledgePointId,
      skill,
      level,
      evidenceIds: sorted.map((e) => (e as { id?: string }).id ?? '').filter(Boolean),
      lastReviewedAt: sorted.length > 0 ? sorted[sorted.length - 1].timestamp : null,
      consecutiveCorrect: 0,
      updatedAt: nowIso(),
    });
  }
  await db.transaction('rw', db.mastery, async () => {
    await db.mastery.where('profileId').equals(profileId).delete();
    await db.mastery.bulkPut(states);
  });
}

/** 按技能汇总掌握分布（六项能力成长面板 S19 用） */
export async function masteryBySkill(profileId: string): Promise<Map<Skill, Map<MasteryLevel, number>>> {
  const rows = await db.mastery.where('profileId').equals(profileId).toArray();
  const bySkill = new Map<Skill, Map<MasteryLevel, number>>();
  for (const row of rows) {
    if (!bySkill.has(row.skill)) bySkill.set(row.skill, new Map());
    const levels = bySkill.get(row.skill) as Map<MasteryLevel, number>;
    levels.set(row.level, (levels.get(row.level) ?? 0) + 1);
  }
  return bySkill;
}
