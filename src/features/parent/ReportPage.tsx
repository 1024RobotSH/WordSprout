/**
 * S19 六项能力成长面板 + S20 能力证据详情（PRD 7.4 / 9.3.1）
 * - 每项能力展示掌握等级分布（四级，图标+文字，不以颜色为唯一表达）、知识点数、证据数、待复习数
 * - 点击能力卡展开证据详情：每条证据 = 知识点 + 题型 + 结果（独立/借助提示/跳过）+ 时间
 * - 口语能力证据显示家长标记等级（8.6.1）
 */
import { useEffect, useMemo, useState } from 'react';
import { AppBar } from '@/components/AppBar';
import { Chip } from '@/components/ui';
import { t } from '@/services/copy';
import { useApp } from '@/services/storage/AppContext';
import { db } from '@/services/storage/db';
import { masteryBySkill } from '@/services/progress/masteryService';
import { getKnowledgePointTitle } from '@/services/courseData';
import { SPEAKING_LEVEL_LABELS } from '@/services/speaking/speakingService';
import type { MasteryLevel, Skill, SkillEvidence } from '@/data/entities';

const SKILLS: { skill: Skill; ic: string; labelKey: string }[] = [
  { skill: 'listening', ic: '👂', labelKey: 'copy.report.skillListening' },
  { skill: 'speaking', ic: '🗣️', labelKey: 'copy.report.skillSpeaking' },
  { skill: 'phonological', ic: '🎵', labelKey: 'copy.report.skillPhonological' },
  { skill: 'phonics', ic: '🔤', labelKey: 'copy.report.skillPhonics' },
  { skill: 'reading', ic: '📖', labelKey: 'copy.report.skillReading' },
  { skill: 'languageUse', ic: '🌍', labelKey: 'copy.report.skillLanguageUse' },
];

const LEVEL_ORDER: MasteryLevel[] = ['untouched', 'learning', 'emerging', 'independent'];
const LEVEL_META: Record<MasteryLevel, { ic: string; labelKey: string }> = {
  untouched: { ic: '⚪', labelKey: 'copy.report.levelUntouched' },
  learning: { ic: '🌱', labelKey: 'copy.report.levelLearning' },
  emerging: { ic: '🌿', labelKey: 'copy.report.levelEmerging' },
  independent: { ic: '🌳', labelKey: 'copy.report.levelIndependent' },
};

interface SkillStats {
  counts: Record<MasteryLevel, number>;
  kpCount: number;
  evidenceCount: number;
  dueCount: number;
}

export function ReportPage() {
  const { profile, settings } = useApp();
  const [stats, setStats] = useState<Map<Skill, SkillStats> | null>(null);
  const [selected, setSelected] = useState<Skill | null>(null);
  const [evidence, setEvidence] = useState<SkillEvidence[]>([]);
  const zh = settings?.zhAssist;

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    void (async () => {
      const bySkill = await masteryBySkill(profile.id);
      const evRows = await db.evidence.where('profileId').equals(profile.id).toArray();
      const now = new Date();
      const dueRows = await db.reviewSchedule
        .where('profileId')
        .equals(profile.id)
        .and((s) => Date.parse(s.dueAt) <= now.getTime())
        .toArray();
      const dueKps = new Set(dueRows.map((r) => r.knowledgePointId));

      const next = new Map<Skill, SkillStats>();
      for (const { skill } of SKILLS) {
        const counts: Record<MasteryLevel, number> = { untouched: 0, learning: 0, emerging: 0, independent: 0 };
        const skillMastery = bySkill.get(skill);
        if (skillMastery) {
          for (const [level, n] of skillMastery) counts[level] = n;
        }
        const skillEv = evRows.filter((e) => e.skill === skill);
        const kpSet = new Set(skillEv.map((e) => e.knowledgePointId));
        next.set(skill, {
          counts,
          kpCount: kpSet.size,
          evidenceCount: skillEv.length,
          dueCount: [...kpSet].filter((kp) => dueKps.has(kp)).length,
        });
      }
      if (!cancelled) setStats(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [profile]);

  const openSkill = useMemo(
    () => async (skill: Skill) => {
      if (!profile) return;
      const rows = await db.evidence
        .where('profileId')
        .equals(profile.id)
        .and((e) => e.skill === skill)
        .toArray();
      rows.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
      setEvidence(rows);
      setSelected(skill);
    },
    [profile],
  );

  if (!profile || !stats) return <div className="screen" aria-busy="true" />;

  const totalKps = [...stats.values()].reduce((s, x) => s + x.kpCount, 0);

  return (
    <div className="screen">
      <AppBar
        title={selected ? t('copy.report.evidenceTitle', undefined, zh) : t('copy.report.title', undefined, zh)}
        onBack={selected ? () => setSelected(null) : undefined}
      />
      <div className="content">
        <div className="scroll">
          {selected ? (
            <EvidenceList skill={selected} rows={evidence} zh={zh} />
          ) : totalKps === 0 ? (
            <div className="center-col" style={{ paddingTop: 60 }}>
              <div style={{ fontSize: 72 }}>🌱</div>
              <h2 style={{ fontSize: 28, margin: '12px 0 8px' }}>{t('copy.report.noData', undefined, zh)}</h2>
              <p style={{ fontSize: 19, color: 'var(--ink-500)' }}>{t('copy.report.noDataSub', undefined, zh)}</p>
            </div>
          ) : (
            <>
              <p style={{ fontSize: 18, color: 'var(--ink-500)', fontWeight: 700, margin: '0 0 4px' }}>
                {t('copy.report.sub', undefined, zh)}
              </p>
              <p style={{ fontSize: 16, color: 'var(--ink-400)', fontWeight: 600, margin: '0 0 16px' }}>
                {t('copy.report.levelNote', undefined, zh)}
              </p>
              <div className="parent-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                {SKILLS.map(({ skill, ic, labelKey }) => {
                  const s = stats.get(skill) as SkillStats;
                  return (
                    <button key={skill} className="parent-card blue" onClick={() => void openSkill(skill)}>
                      <div className="pc-ic">{ic}</div>
                      <div style={{ textAlign: 'left' }}>
                        <div className="pc-t">{t(labelKey as never, undefined, zh)}</div>
                        <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--ink-500)', margin: '2px 0 6px' }}>
                          {LEVEL_ORDER.map((lv) => (s.counts[lv] > 0 ? `${LEVEL_META[lv].ic}${s.counts[lv]}` : '')).filter(Boolean).join(' ')}
                        </div>
                        <div className="pc-d">
                          {t('copy.report.kpCount', { n: s.kpCount }, zh)} · {t('copy.report.evidenceCount', { n: s.evidenceCount }, zh)}
                          {s.dueCount > 0 ? ` · ${t('copy.report.dueCount', { n: s.dueCount }, zh)}` : ''}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function EvidenceList({ skill, rows, zh }: { skill: Skill; rows: SkillEvidence[]; zh: Parameters<typeof t>[2] }) {
  const skillMeta = SKILLS.find((s) => s.skill === skill);
  if (rows.length === 0) {
    return (
      <div className="center-col" style={{ paddingTop: 60 }}>
        <div style={{ fontSize: 72 }}>{skillMeta?.ic ?? '🔎'}</div>
        <p style={{ fontSize: 20, color: 'var(--ink-500)', marginTop: 12 }}>{t('copy.report.evidenceEmpty', undefined, zh)}</p>
      </div>
    );
  }
  return (
    <>
      <p style={{ fontSize: 18, color: 'var(--ink-500)', fontWeight: 700, margin: '0 0 14px' }}>
        {t('copy.report.evidenceSub', undefined, zh)}
      </p>
      {rows.map((e) => {
        const date = new Date(e.timestamp);
        const when = `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
        const resultLabel =
          e.result === 'skipped'
            ? t('copy.report.evidenceSkipped', undefined, zh)
            : e.independent
              ? t('copy.report.evidenceIndependent', undefined, zh)
              : t('copy.report.evidenceHint', undefined, zh);
        const speakingLabel = e.speakingLevel ? SPEAKING_LEVEL_LABELS[e.speakingLevel].zh : null;
        return (
          <div key={e.id} className="card" style={{ marginBottom: 10, padding: '12px 16px', textAlign: 'left', boxShadow: 'none' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 18, fontWeight: 800, color: 'var(--ink-900)' }}>{getKnowledgePointTitle(e.knowledgePointId)}</span>
              <Chip>{e.activityType}</Chip>
              <Chip color={e.result === 'correct' ? 'green' : 'orange'}>
                {speakingLabel ?? resultLabel}
              </Chip>
              <span style={{ marginLeft: 'auto', fontSize: 16, color: 'var(--ink-400)', fontWeight: 600 }}>{when}</span>
            </div>
          </div>
        );
      })}
    </>
  );
}
