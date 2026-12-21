/**
 * S04 课程详情（UI 稿：目标 / 预计时长 / 活动路径预览 / 断点 / 亲子陪学卡）
 * - 断点：最近一次未完成会话（活动级，PRD 8.1.1）
 * - 开始按钮：无可用课程时给出明确提示，不做假按钮
 */
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppBar } from '@/components/AppBar';
import { Button, Chip, ParentTip, PicFrame } from '@/components/ui';
import { t } from '@/services/copy';
import { getLesson, getLessonWords, getKnowledgePointTitle, getUnit } from '@/services/courseData';
import { ACTIVITY_TYPE_LABELS } from '@/data/activityTypes';
import { useApp } from '@/services/storage/AppContext';
import { db } from '@/services/storage/db';
import type { LearningSession } from '@/data/entities';

export function LessonDetailPage() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const navigate = useNavigate();
  const { profile, settings, ready } = useApp();
  const [resume, setResume] = useState<LearningSession | null>(null);

  const lesson = lessonId ? getLesson(lessonId) : undefined;
  const unit = lesson ? getUnit(lesson.unitId) : undefined;
  const level = unit ? (unit.level ?? 0) : 0;
  const words = lesson ? getLessonWords(lesson) : [];

  useEffect(() => {
    if (!ready || !profile || !lessonId) return;
    let cancelled = false;
    void (async () => {
      const latest = await db.sessions
        .where('profileId')
        .equals(profile.id)
        .and((s) => s.lessonId === lessonId && s.completed === false && s.resumePoint !== null)
        .reverse()
        .sortBy('updatedAt');
      if (!cancelled) setResume(latest[0] ?? null);
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, profile, lessonId]);

  if (!ready || !lesson || !unit) {
    return (
      <div className="screen">
        <AppBar title="" backToHome />
        <div className="content">
          <div className="card empty-state">
            <b>🔍</b>
            没有找到这节课
          </div>
        </div>
      </div>
    );
  }

  const heroEmoji = words[0]?.emoji ?? '📖';
  const heroImage = words[0]?.image;
  const resumeIndex = resume?.resumePoint?.activityIndex ?? -1;
  const coveredWordIds = new Set(
    lesson.learningObjectives
      .filter((kp) => kp.startsWith('kp:word.'))
      .map((kp) => kp.slice('kp:word.'.length)),
  );
  const extraWords = words
    .filter((w) => !coveredWordIds.has(w.id))
    .slice(0, Math.max(0, 3 - lesson.learningObjectives.length));

  const start = () => {
    navigate(`/lesson/${lesson.lessonId}/play`);
  };

  return (
    <div className="screen">
      <AppBar title={`${lesson.title}`} />
      <div className="content">
        <div className="scroll">
          <div className="detail-hero">
            <PicFrame emoji={heroEmoji} imageId={heroImage} className="inline" />
            <Chip color="blue" className="dh-chip">
              Level {level} · Unit {unit.order}
            </Chip>
            <h2>{lesson.title}</h2>
            <div className="dh-meta">
              {t('copy.detail.minutes', { m: lesson.estimatedMinutes }, settings?.zhAssist)}
            </div>
          </div>

          <div style={{ fontSize: 23, fontWeight: 800, margin: '22px 0 12px' }}>
            {t('copy.detail.objectives', undefined, settings?.zhAssist)}
          </div>
          <div className="obj-grid">
            {lesson.learningObjectives.map((kp) => (
              <div className="obj" key={kp}>
                <div className="o-ic">{objectiveEmoji(kp)}</div>
                <div className="o-t">{getKnowledgePointTitle(kp)}</div>
              </div>
            ))}
            {extraWords.map((w) => (
              <div className="obj" key={w.id}>
                <div className="o-ic">{objectiveEmoji(`kp:word.${w.id}`)}</div>
                <div className="o-t">{getKnowledgePointTitle(`kp:word.${w.id}`)}</div>
              </div>
            ))}
          </div>

          {lesson.activities.length > 0 && (
            <>
              <div style={{ fontSize: 23, fontWeight: 800, margin: '0 0 6px' }}>
                {t('copy.detail.path', undefined, settings?.zhAssist)}
              </div>
              <div className="path-preview">
                {lesson.activities.map((act, i) => (
                  <div key={act.activityId} style={{ display: 'contents' }}>
                    <div className="path-step">
                      <span className="ps-n">{i + 1}</span>
                      <span>{ACTIVITY_TYPE_LABELS[act.gCode] ?? act.type}</span>
                    </div>
                    {i < lesson.activities.length - 1 && <div className="path-line" />}
                  </div>
                ))}
              </div>
            </>
          )}

          {resumeIndex >= 0 && (
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--ink-500)', marginTop: 12 }}>
              {t('copy.detail.resume', { i: resumeIndex + 1, n: lesson.activities.length, name: lesson.title }, settings?.zhAssist)}
            </div>
          )}

          <ParentTip text={lesson.parentTip} />
        </div>
      </div>

      <div className="bottom-bar">
        <Button block onClick={start}>
          {resumeIndex >= 0
            ? t('copy.detail.continue', { i: resumeIndex + 1, n: lesson.activities.length }, settings?.zhAssist)
            : t('copy.detail.start', undefined, settings?.zhAssist)}
        </Button>
      </div>
    </div>
  );
}

/** 知识点图标（与能力域对应） */
function objectiveEmoji(kpId: string): string {
  if (kpId.startsWith('kp:word.')) return '👂';
  if (kpId.startsWith('kp:letter.')) return '🔤';
  if (kpId.startsWith('kp:phonics.')) return '🧩';
  if (kpId.startsWith('kp:speak.')) return '🗣️';
  if (kpId.startsWith('kp:read.')) return '📖';
  if (kpId.startsWith('kp:phonemic.')) return '🎵';
  return '🌟';
}
