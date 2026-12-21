/**
 * S03 课程地图（UI 稿：Level 行 ✓/当前/🔒 + 先修锁定弹窗 S25）
 * 三级浏览：Level（6 个）→ Unit → Lesson；解锁状态由 8.2.1 纯函数判定。
 * 复习入口不受锁定影响。
 */
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AppBar } from '@/components/AppBar';
import { Button, Modal } from '@/components/ui';
import { SproutBuddy } from '@/components/SproutBuddy';
import { TabBar } from '@/components/TabBar';
import { t } from '@/services/copy';
import { useToast } from '@/components/Toast';
import { course, getLessonsOfUnit, getUnitsOfLevel, localizedTitle } from '@/services/courseData';
import {
  findNextLesson,
  getLessonStatus,
  getLevelStatus,
  getUnitStatus,
  type UnlockContext,
} from '@/services/progress/unlock';
import type { CheckpointMastery } from '@/services/progress/checkpoint';
import { useApp } from '@/services/storage/AppContext';
import { db } from '@/services/storage/db';
import type { LearningSession } from '@/data/entities';

type View = { kind: 'levels' } | { kind: 'units'; level: number } | { kind: 'lessons'; unitId: string };
type LockTarget = { kind: 'level'; level: number } | { kind: 'unit'; unitId: string } | { kind: 'lesson'; lessonId: string };
type MapNavState = { view?: 'lessons'; unitId?: string } | null;

const unitEmoji: Record<number, string> = {
  1: '👋', 2: '🪑', 3: '🎨', 4: '🔢', 5: '🐾', 6: '👨‍👩‍👧', 7: '🖐️', 8: '🍎',
};

export function MapPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { show } = useToast();
  const { profile, settings, ready } = useApp();
  const [completedLessonIds, setCompletedLessonIds] = useState<Set<string>>(new Set());
  const [masteryStates, setMasteryStates] = useState<CheckpointMastery[]>([]);
  const [view, setView] = useState<View>(() => {
    const st = location.state as MapNavState;
    return st?.view === 'lessons' && st.unitId ? { kind: 'lessons', unitId: st.unitId } : { kind: 'levels' };
  });
  const [lockTarget, setLockTarget] = useState<LockTarget | null>(null);

  useEffect(() => {
    if (!ready || !profile) return;
    let cancelled = false;
    void (async () => {
      const sessions: LearningSession[] = await db.sessions
        .where('profileId')
        .equals(profile.id)
        .and((s) => s.completed === true)
        .toArray();
      // 掌握状态（7.2.1）：检查点解锁（8.2.1）以 (knowledgePointId) 取最佳等级
      const mastery = await db.mastery.where('profileId').equals(profile.id).toArray();
      if (!cancelled) {
        setCompletedLessonIds(new Set(sessions.map((s) => s.lessonId)));
        setMasteryStates(mastery.map((m) => ({ knowledgePointId: m.knowledgePointId, level: m.level })));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, profile]);

  const ctx: UnlockContext = useMemo(
    () => ({
      completedLessonIds,
      masteryStates,
      openedUnits: settings?.openedUnits ?? [],
      openedLevels: settings?.openedLevels ?? [],
    }),
    [completedLessonIds, masteryStates, settings?.openedUnits, settings?.openedLevels],
  );

  const levels = course.levels;
  const units = course.units;
  const lessons = course.lessons;

  const overallDone = useMemo(() => {
    const total = course.lessons.length;
    return total === 0 ? 0 : Math.round((completedLessonIds.size / total) * 100);
  }, [completedLessonIds]);

  if (!ready || !profile) return <div className="screen" aria-busy="true" />;

  const nextLesson = findNextLesson(levels, units, lessons, ctx);
  const currentLevel = nextLesson ? nextLesson.level : 0;

  const zh = settings?.zhAssist;
  const viewLevel = view.kind === 'units' ? course.levels.find((l) => l.level === view.level) : undefined;
  const viewUnit = view.kind === 'lessons' ? course.units.find((u) => u.id === view.unitId) : undefined;
  const title = view.kind === 'levels'
    ? t('copy.map.title', undefined, zh)
    : view.kind === 'units'
      ? `${viewLevel ? localizedTitle(viewLevel, zh) : ''} · ${t('copy.map.unitsTitle', undefined, zh)}`
      : (viewUnit ? localizedTitle(viewUnit, zh) : '');

  const back = () => {
    if (view.kind === 'lessons') {
      const unit = course.units.find((u) => u.id === view.unitId);
      setView(unit ? { kind: 'units', level: unit.level } : { kind: 'levels' });
    } else if (view.kind === 'units') {
      setView({ kind: 'levels' });
    } else {
      navigate('/home');
    }
  };

  return (
    <div className="screen">
      <AppBar title={title} backToHome={view.kind === 'levels'} onBack={back} />
      <div className="content">
        <div className="scroll map-path">
          {view.kind === 'levels' && (
            <>
              <div className="map-hero">
                <SproutBuddy size={42} className="bob" />
                <div>
                  <b>{t('copy.map.heroTitle', undefined, settings?.zhAssist)}</b>
                  <span>
                    {t('copy.map.heroSub', { level: currentLevel, pct: overallDone }, settings?.zhAssist)}
                  </span>
                </div>
                <div className="mh-emo" aria-hidden="true">🌈</div>
              </div>
              {levels.map((level) => {
                const status = getLevelStatus(level, levels, units, ctx);
                return (
                  <button
                    key={level.id}
                    className="level-row"
                    onClick={() => {
                      if (status === 'locked') {
                        setLockTarget({ kind: 'level', level: level.level });
                      } else if (status === 'coming') {
                        show(t('copy.common.comingSoon', { name: localizedTitle(level, zh) }, zh));
                      } else {
                        setView({ kind: 'units', level: level.level });
                      }
                    }}
                  >
                    <div className={`level-node ${status}`}>
                      {status === 'done' ? '✓' : status === 'locked' ? '🔒' : status === 'coming' ? '⏳' : level.emoji}
                    </div>
                    <div className="level-info">
                      <div className="lt">{localizedTitle(level, zh)}</div>
                      {zh !== 'off' && <div className="ld">{level.description}</div>}
                      <div className="level-prog">
                        <i
                          style={{
                            width: `${levelProgress(level, units, completedLessonIds)}%`,
                            background: status === 'done' ? 'var(--green-500)' : status === 'current' ? 'var(--orange-500)' : 'var(--locked-bg)',
                          }}
                        />
                      </div>
                    </div>
                    <span className={`level-badge ${status === 'current' ? 'chip orange' : 'chip'}`}>
                      {status === 'done'
                        ? t('copy.map.done', undefined, settings?.zhAssist)
                        : status === 'current'
                          ? t('copy.map.continue', undefined, settings?.zhAssist)
                          : status === 'coming'
                            ? t('copy.map.coming', undefined, settings?.zhAssist)
                            : t('copy.map.locked', undefined, settings?.zhAssist)}
                    </span>
                  </button>
                );
              })}
            </>
          )}

          {view.kind === 'units' && (
            <>
              <div className="map-hero">
                <span aria-hidden="true" style={{ fontSize: 30 }}>🌱</span>
                <div>
                  <b>{viewLevel ? localizedTitle(viewLevel, zh) : ''}</b>
                  <span>{zh === 'off' ? '' : (viewLevel?.description ?? '')}</span>
                </div>
              </div>
              {getUnitsOfLevel(view.level).map((unit) => {
                const status = getUnitStatus(unit, units, levels, ctx);
                const doneCount = unit.lessonIds.filter((id) => completedLessonIds.has(id)).length;
                return (
                  <button
                    key={unit.id}
                    className="level-row"
                    onClick={() => (status === 'locked' ? setLockTarget({ kind: 'unit', unitId: unit.id }) : setView({ kind: 'lessons', unitId: unit.id }))}
                  >
                    <div className={`level-node ${status === 'done' ? 'done' : status === 'locked' || status === 'upcoming' ? 'lock' : status === 'current' ? 'now' : ''}`}>
                      {status === 'done' ? '✓' : status === 'locked' || status === 'upcoming' ? '🔒' : unitEmoji[unit.order] ?? '📚'}
                    </div>
                    <div className="level-info">
                      <div className="lt">{localizedTitle(unit, zh)}</div>
                      <div className="ld">
                        {t('copy.map.lessonsUnit', { n: unit.lessonIds.length }, settings?.zhAssist)}
                        {doneCount > 0 ? ` · ${doneCount}/${unit.lessonIds.length}` : ''}
                      </div>
                    </div>
                    <span className={`level-badge ${status === 'current' ? 'chip orange' : 'chip'}`}>
                      {status === 'done'
                        ? t('copy.map.unitDone', undefined, settings?.zhAssist)
                        : status === 'current'
                          ? t('copy.map.unitNow', undefined, settings?.zhAssist)
                          : status === 'upcoming'
                            ? `🔒 ${t('copy.map.unitUpcoming', undefined, settings?.zhAssist)}`
                            : `🔒 ${t('copy.map.unitLocked', undefined, settings?.zhAssist)}`}
                    </span>
                  </button>
                );
              })}
            </>
          )}

          {view.kind === 'lessons' && (
            <>
              {getLessonsOfUnit(view.unitId).map((lesson) => {
                const done = completedLessonIds.has(lesson.lessonId);
                const status = viewUnit ? getLessonStatus(lesson, viewUnit, units, levels, ctx) : 'locked';
                const locked = !done && (status === 'locked' || status === 'upcoming');
                return (
                  <button
                    key={lesson.lessonId}
                    className="level-row"
                    onClick={() =>
                      locked
                        ? setLockTarget({ kind: 'lesson', lessonId: lesson.lessonId })
                        : navigate(`/lesson/${lesson.lessonId}`)
                    }
                  >
                    <div className={`level-node ${done ? 'done' : locked ? 'lock' : 'now'}`}>
                      {done ? '✓' : locked ? '🔒' : lesson.order}
                    </div>
                    <div className="level-info">
                      <div className="lt">{lesson.title}</div>
                      <div className="ld">
                        {t('copy.detail.minutes', { m: lesson.estimatedMinutes }, settings?.zhAssist)} ·{' '}
                        {t('copy.map.objectivesCount', { n: lesson.learningObjectives.length }, settings?.zhAssist)}
                      </div>
                    </div>
                    <span className={`level-badge ${done || locked ? 'chip' : 'chip orange'}`}>
                      {done
                        ? t('copy.map.done', undefined, settings?.zhAssist)
                        : locked
                          ? `🔒 ${t('copy.map.unitLocked', undefined, settings?.zhAssist)}`
                          : t('copy.map.continue', undefined, settings?.zhAssist)}
                    </span>
                  </button>
                );
              })}
            </>
          )}
        </div>
      </div>

      <TabBar active="map" />

      {lockTarget !== null && (() => {
        const lockBody = (() => {
          if (lockTarget.kind === 'level') {
            return t(
              'copy.lock.body',
              { level: `Level ${lockTarget.level}`, prev: `Level ${lockTarget.level - 1}` },
              settings?.zhAssist,
            );
          }
          if (lockTarget.kind === 'lesson') {
            const lesson = course.lessons.find((l) => l.lessonId === lockTarget.lessonId);
            const lessonUnit = lesson ? course.units.find((u) => u.id === lesson.unitId) : undefined;
            const idx = lesson && lessonUnit ? lessonUnit.lessonIds.indexOf(lesson.lessonId) : -1;
            const prevLesson = lessonUnit && idx > 0
              ? course.lessons.find((l) => l.lessonId === lessonUnit.lessonIds[idx - 1])
              : undefined;
            return t(
              'copy.lock.lessonBody',
              { lesson: lesson?.title ?? '', prev: prevLesson?.title ?? '' },
              settings?.zhAssist,
            );
          }
          const unit = course.units.find((u) => u.id === lockTarget.unitId);
          const levelUnits = unit ? getUnitsOfLevel(unit.level) : [];
          const prevUnit = unit ? levelUnits.find((u) => u.order === unit.order - 1) : undefined;
          return t(
            'copy.lock.unitBody',
            { unit: unit ? localizedTitle(unit, zh) : '', prev: prevUnit ? localizedTitle(prevUnit, zh) : '' },
            zh,
          );
        })();
        return (
        <Modal onClose={() => setLockTarget(null)} ariaLabel="先修锁定说明">
          <div className="m-em" style={{ marginBottom: -4 }}>🌱</div>
          <h3 style={{ textAlign: 'left' }}>{t('copy.lock.title', undefined, settings?.zhAssist)}</h3>
          <p style={{ marginBottom: 12, textAlign: 'left' }}>{lockBody}</p>
          <div
            style={{
              background: 'var(--green-050)',
              borderRadius: 18,
              padding: '14px 18px',
              fontSize: 18,
              fontWeight: 600,
              color: 'var(--ink-700)',
              lineHeight: 1.6,
              marginBottom: 12,
              textAlign: 'left',
            }}
          >
            {t('copy.lock.note1', undefined, settings?.zhAssist)}
            <br />
            {t('copy.lock.note2', undefined, settings?.zhAssist)}
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="ghost" size="sm" onClick={() => setLockTarget(null)}>
              {t('copy.lock.gotIt', undefined, settings?.zhAssist)}
            </Button>
            {nextLesson && (
              <Button size="sm" onClick={() => { setLockTarget(null); navigate(`/lesson/${nextLesson.lessonId}`); }}>
                {t('copy.lock.goCurrent', undefined, settings?.zhAssist)}
              </Button>
            )}
          </div>
        </Modal>
        );
      })()}
    </div>
  );
}

/** Level 进度：已定义课程中完成的课占比（规划总量仅在描述中展示） */
function levelProgress(
  level: { level: number },
  units: readonly { level: number; lessonIds: readonly string[] }[],
  completedLessonIds: ReadonlySet<string>,
): number {
  const lessonIds = units.filter((u) => u.level === level.level).flatMap((u) => u.lessonIds);
  if (lessonIds.length === 0) return 0;
  return Math.round((lessonIds.filter((id) => completedLessonIds.has(id)).length / lessonIds.length) * 100);
}
