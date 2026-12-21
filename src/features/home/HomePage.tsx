/**
 * S02 儿童首页（UI 稿：大卡片、少文字、无广告；右上角家长入口进入家长验证门）
 * 数据全部来自本地 IndexedDB（真实状态，不做假数据）：
 * - 继续学习：最近一次未完成会话（活动级断点）；无会话时推荐第一个已解锁未完成课程
 * - 今日计划条：到期复习数 + 下一课推荐（buildDailyPlan）
 * - ⭐ 计数：RewardRecord 汇总
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SproutBuddy } from '@/components/SproutBuddy';
import { TabBar } from '@/components/TabBar';
import { useToast } from '@/components/Toast';
import { t } from '@/services/copy';
import { course, getLesson, getLessonWords, getUnit, localizedTitle } from '@/services/courseData';
import { buildDailyPlan, type DailyPlan } from '@/services/plan/dailyPlan';
import { useApp } from '@/services/storage/AppContext';
import { db } from '@/services/storage/db';
import { getDueReviewItems, type DueReviewItem } from '@/services/review/reviewService';
import { localDayKey } from '@/services/progress/rewards';
import { todayStudyMinutes } from '@/services/plan/studyTime';
import type { CheckpointMastery } from '@/services/progress/checkpoint';
import type { LearningSession } from '@/data/entities';

interface HomeData {
  completedLessonIds: Set<string>;
  masteryStates: CheckpointMastery[];
  resumeSession: LearningSession | null;
  stars: number;
  collectedWords: number;
  todayMinutes: number;
  completedToday: number;
  reviewItems: DueReviewItem[];
  completedReviewToday: number;
}

export function HomePage() {
  const navigate = useNavigate();
  const { show } = useToast();
  const { profile, settings, ready } = useApp();
  const [data, setData] = useState<HomeData | null>(null);

  const zh = (settings?.zhAssist ?? 'initial') !== 'off';

  useEffect(() => {
    if (!ready || !profile) return;
    let cancelled = false;
    void (async () => {
      const sessions = await db.sessions.where('profileId').equals(profile.id).toArray();
      const completedLessonIds = new Set(
        sessions.filter((s) => s.completed).map((s) => s.lessonId),
      );
      const resumeSession =
        sessions
          .filter((s) => !s.completed && s.resumePoint)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;
      const rewards = await db.rewards.where('profileId').equals(profile.id).toArray();
      const stars = rewards.filter((r) => r.type === 'star').reduce((sum, r) => sum + starValue(r.reason), 0);
      const evidence = await db.evidence.where('profileId').equals(profile.id).toArray();
      const collectedWordKps = new Set(
        evidence.filter((e) => e.knowledgePointId.startsWith('kp:word.')).map((e) => e.knowledgePointId),
      );
      // 与单词宝箱口径一致：完成课程即收集该课全部词汇
      for (const lesson of course.lessons) {
        if (!completedLessonIds.has(lesson.lessonId)) continue;
        for (const wordId of lesson.vocabulary) collectedWordKps.add(`kp:word.${wordId}`);
      }
      const collectedWords = collectedWordKps.size;
      const now = new Date();
      const dayKey = localDayKey(now);
      const isToday = (iso: string) => localDayKey(new Date(iso)) === dayKey;
      const todayMinutes = todayStudyMinutes(sessions, now);
      const completedToday = sessions.filter((s) => s.completed && s.endedAt && isToday(s.endedAt)).length;
      // 今日计划完整版（7.6）：到期复习清单（7.5.1）+ 当日已完成的复习任务数
      const reviewItems = await getDueReviewItems(profile.id);
      const completedReviewToday = rewards.filter(
        (r) => r.reason === 'review_complete' && r.dateKey === dayKey,
      ).length;
      const mastery = await db.mastery.where('profileId').equals(profile.id).toArray();
      const masteryStates = mastery.map((m) => ({ knowledgePointId: m.knowledgePointId, level: m.level }));
      if (!cancelled) {
        setData({ completedLessonIds, masteryStates, resumeSession, stars, collectedWords, todayMinutes, completedToday, reviewItems, completedReviewToday });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, profile]);

  const plan: DailyPlan | null = useMemo(() => {
    if (!profile) return null;
    return buildDailyPlan({
      levels: course.levels,
      units: course.units,
      lessons: course.lessons,
      ctx: {
        completedLessonIds: data?.completedLessonIds ?? new Set(),
        masteryStates: data?.masteryStates ?? [],
        openedUnits: settings?.openedUnits ?? [],
        openedLevels: settings?.openedLevels ?? [],
      },
      completedToday: data?.completedToday ?? 0,
      dueReviewCount: data?.reviewItems.length ?? 0,
      reviewItems: data?.reviewItems,
      completedReviewToday: data?.completedReviewToday ?? 0,
      todayMinutes: data?.todayMinutes ?? 0,
      dailySoftLimitMinutes: settings?.dailySoftLimitMinutes ?? 15,
      resumeSession: data?.resumeSession ?? null,
    });
  }, [profile, data, settings]);

  if (!ready || !profile || !data || !plan) {
    return <div className="screen" aria-busy="true" />;
  }

  const resumeLesson = plan.resumeLessonId ? getLesson(plan.resumeLessonId) : undefined;
  const nextLesson = plan.nextLessonId ? getLesson(plan.nextLessonId) : undefined;
  const targetLesson = resumeLesson ?? nextLesson;
  const targetUnit = targetLesson ? getUnit(targetLesson.unitId) : undefined;
  const targetWords = targetLesson ? getLessonWords(targetLesson) : [];

  const goContinue = () => {
    if (targetLesson) navigate(`/lesson/${targetLesson.lessonId}`);
    else show(t('copy.home.allDone', undefined, settings?.zhAssist));
  };

  const planText = (() => {
    if (plan.reachedSoftLimit) return t('copy.home.softLimit', undefined, settings?.zhAssist);
    if (plan.studiedToday && !nextLesson) return t('copy.home.planDoneAll', undefined, settings?.zhAssist);
    const title = nextLesson ? `${nextLesson.title}` : '';
    if (plan.reviewCount > 0) {
      return `${t('copy.home.planReview', { n: plan.reviewCount }, settings?.zhAssist)} → ${t('copy.home.planNext', { title }, settings?.zhAssist)}`;
    }
    return title ? t('copy.home.planNoReview', { title }, settings?.zhAssist) : t('copy.home.planDoneAll', undefined, settings?.zhAssist);
  })();

  return (
    <div className="screen">
      <div className="buddy tip" style={{ right: 22, bottom: 110 }}>
        <SproutBuddy size={76} />
      </div>
      <div className="home-body">
        <div className="home-head">
          <div className="avatar">{profile.avatar}</div>
          <div>
            <div className="hi">
              {t('copy.home.hello', { name: profile.nickname }, settings?.zhAssist)}
            </div>
            <div className="hh">{t('copy.home.title', undefined, settings?.zhAssist)}</div>
          </div>
          <div style={{ flex: 1 }} />
          <button
            className="chip orange"
            style={{ border: 'none', cursor: 'pointer' }}
            onClick={() => navigate('/rewards')}
            aria-label={t('copy.home.starsTitle', undefined, settings?.zhAssist)}
          >
            ⭐ {data.stars}
          </button>
          <button
            className="chip"
            style={{ border: 'none', cursor: 'pointer' }}
            title={t('copy.parent.title', undefined, settings?.zhAssist)}
            aria-label={t('copy.parent.title', undefined, settings?.zhAssist)}
            onClick={() => navigate('/parent-gate')}
          >
            👨‍👩‍👧 {t('copy.home.parentEntry', undefined, settings?.zhAssist)}
          </button>
        </div>

        <div className="home-plan">
          <span className="hp-tag">
            {t(plan.reachedSoftLimit ? 'copy.home.restTag' : 'copy.home.planTag', undefined, settings?.zhAssist)}
          </span>
          <span>{planText}</span>
          <span className="hp-time">
            {t('copy.home.todayMinutes', { m: plan.todayMinutes, limit: settings?.dailySoftLimitMinutes ?? 15 }, settings?.zhAssist)}
          </span>
        </div>

        <div className="home-grid">
          <button className="tile big" onClick={goContinue}>
            <div className="tic">
              {data.resumeSession
                ? t('copy.home.continueResume', { i: plan.resumeActivityIndex + 1, n: targetLesson?.activities.length ?? 0 }, settings?.zhAssist)
                : t('copy.home.continueFirst', undefined, settings?.zhAssist)}
            </div>
            <div>
              <div className="ttl">
                {targetLesson ? targetLesson.title : t('copy.home.continueNoResume', undefined, settings?.zhAssist)}
              </div>
              <div className="sub">
                {targetUnit && targetLesson
                  ? t('copy.home.continueSub', { unit: localizedTitle(targetUnit, settings?.zhAssist), lesson: targetLesson.title }, settings?.zhAssist)
                  : t('copy.home.continueFirstSub', undefined, settings?.zhAssist)}
              </div>
              {targetWords.length > 0 && (
                <div className="sub">
                  {targetWords.map((w) => `${w.emoji ?? ''} ${w.word}`).join(' · ')}
                </div>
              )}
            </div>
            <div className="big-ic">🔤</div>
            <span className="cta">{t('copy.home.continueCta', undefined, settings?.zhAssist)}</span>
          </button>

          <button className="tile green" onClick={() => navigate('/map')}>
            <div className="tic">{zh ? '学习地图' : 'Map'}</div>
            <div className="ttl">{t('copy.home.mapTitle', undefined, settings?.zhAssist)}</div>
            <div className="sub">
              {(() => {
                const level = targetLesson?.level ?? 0;
                const levelLessons = course.lessons.filter((l) => l.level === level);
                const done = levelLessons.filter((l) => data.completedLessonIds.has(l.lessonId)).length;
                return t('copy.home.mapSub', { level, done, total: levelLessons.length }, settings?.zhAssist);
              })()}
            </div>
            <div className="big-ic">🗺️</div>
          </button>

          <button className="tile blue" onClick={() => navigate('/review')}>
            <div className="tic">{zh ? '今日复习' : 'Review'}</div>
            <div className="ttl">{t('copy.home.reviewTitle', undefined, settings?.zhAssist)}</div>
            <div className="sub">
              {plan.reviewCount > 0
                ? t('copy.home.reviewSub', { n: plan.reviewCount }, settings?.zhAssist)
                : t('copy.home.reviewSubNone', undefined, settings?.zhAssist)}
            </div>
            <div className="big-ic">🔁</div>
          </button>

          <button className="tile orange" onClick={() => navigate('/box')}>
            <div className="tic">{zh ? '单词宝箱' : 'Word box'}</div>
            <div className="ttl">{t('copy.home.boxTitle', undefined, settings?.zhAssist)}</div>
            <div className="sub">{t('copy.home.boxSub', { n: data.collectedWords }, settings?.zhAssist)}</div>
            <div className="big-ic">🎁</div>
          </button>
        </div>
      </div>
      <TabBar active="home" />
    </div>
  );
}

/** 星星发放值（PRD 8.5.1）：课 +2 / 复习 +1 / 单元 +5 / 口语记录 +1 */
function starValue(reason: string): number {
  switch (reason) {
    case 'lesson_complete':
      return 2;
    case 'review_complete':
    case 'speaking_log':
      return 1;
    case 'unit_complete':
      return 5;
    default:
      return 0;
  }
}
