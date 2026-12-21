/**
 * S05 课程播放器
 * - 教学步骤：每个课内词汇一张词卡（图 + 词 + 播放/暂停/重播/慢速 0.75×）+ 复习步 + 完成
 * - 音频：AudioManager 状态机；Safari 自动播放限制 → blocked 内联提示；加载失败 → error + 重试
 * - 断点：进课/切步/切后台写入 resumePoint；课程版本变更回退首步（8.1.1）
 * - 后台恢复：返回前台保持暂停，展示 S26 恢复卡，不自动续播（10.6）
 * - 学习计时：单次达到 studyReminderMinutes 温柔提醒（7.6 规则 4，可继续）
 * - 完成：completeSession + 奖励发放（8.5.1）→ 完成页 S12
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppBar } from '@/components/AppBar';
import { Button, Modal, PicFrame, PillProgress, Tag } from '@/components/ui';
import { SproutBuddy } from '@/components/SproutBuddy';
import { useToast } from '@/components/Toast';
import { t } from '@/services/copy';
import { course, getLesson, getLessonWords } from '@/services/courseData';
import { audioManager } from '@/services/audio/AudioManager';
import { playSfx, setSfxEnabled } from '@/services/audio/Sfx';
import { awardStar, totalStars } from '@/services/progress/rewards';
import { completedActivityIds } from '@/services/progress/evidenceService';
import { addStudyTime, completeSession, ensureSession, isValidResume, saveResumePoint } from '@/services/session/sessionService';
import { ActivityHost } from '@/features/activities/ActivityHost';
import { ACTIVITY_TYPE_LABELS } from '@/data/activityTypes';
import { useApp } from '@/services/storage/AppContext';
import { db } from '@/services/storage/db';
import type { AudioState } from '@/services/audio/AudioManager';
import type { ActivityDefinition, VocabularyItem } from '@/data/entities';

interface PlayerStep {
  kind: 'word' | 'activity' | 'review';
  word?: VocabularyItem;
  activity?: ActivityDefinition;
  audioId: string | null;
  label: string;
}

/** 步骤 = 词卡（Learn）×N + 互动活动（Play）×M + 复习步（Review），顺序对应 6.1 课程结构 */
function buildSteps(lessonWords: VocabularyItem[], activities: ActivityDefinition[]): PlayerStep[] {
  const wordSteps: PlayerStep[] = lessonWords.map((w) => ({
    kind: 'word',
    word: w,
    audioId: w.audio,
    label: w.word,
  }));
  const activitySteps: PlayerStep[] = activities.map((a) => ({
    kind: 'activity',
    activity: a,
    audioId: a.promptAudio ?? null,
    label: ACTIVITY_TYPE_LABELS[a.gCode] ?? a.type,
  }));
  return [...wordSteps, ...activitySteps, { kind: 'review', audioId: null, label: 'review' }];
}

export function PlayerPage() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const navigate = useNavigate();
  const { show } = useToast();
  const { profile, settings, ready } = useApp();

  const lesson = lessonId ? getLesson(lessonId) : undefined;
  const words = useMemo(() => (lesson ? getLessonWords(lesson) : []), [lesson]);
  const steps = useMemo(() => buildSteps(words, lesson?.activities ?? []), [words, lesson]);

  const [stepIndex, setStepIndex] = useState(0);
  const [audioState, setAudioState] = useState<AudioState>('idle');
  const [slow, setSlow] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [showResumeCard, setShowResumeCard] = useState(false);
  const [showReminder, setShowReminder] = useState(false);
  const [reminderShown, setReminderShown] = useState(false);
  /** 已完成的活动（本次会话 + 历史记录，完成判定与断点恢复） */
  const [completedActs, setCompletedActs] = useState<Set<string>>(new Set());
  const [finishing, setFinishing] = useState(false);
  const sessionStartRef = useRef<number>(Date.now());
  const sessionIdRef = useRef<string | null>(null);
  sessionIdRef.current = sessionId;
  /** 当前前台学习片段开始时间；切后台/离开/完成时结算写入 studyByDay */
  const activeSinceRef = useRef<number | null>(null);
  const bootRef = useRef(false);

  const accent = settings?.accent ?? 'en-US';

  /* ---------- 会话引导与断点恢复 ---------- */
  useEffect(() => {
    if (!ready || !profile || !lessonId || !lesson) return;
    let cancelled = false;
    void (async () => {
      try {
        const session = await ensureSession(profile.id, lessonId);
        const doneActs = await completedActivityIds(profile.id, lessonId);
        if (cancelled) return;
        setCompletedActs(doneActs);
        setSessionId(session.id);
        const valid = isValidResume(session) && session.resumePoint !== null;
        if (valid && session.resumePoint!.activityIndex < steps.length) {
          setStepIndex(session.resumePoint!.activityIndex);
        } else {
          if (session.resumePoint !== null && !isValidResume(session)) {
            show(t('copy.player.lessonUpdated', undefined, settings?.zhAssist));
          }
          setStepIndex(0);
        }
        sessionStartRef.current = Date.parse(session.startedAt);
        activeSinceRef.current = Date.now();
        bootRef.current = true;
      } catch (err) {
        console.error('[player] 会话初始化失败', err);
        show(t('copy.player.sessionError', undefined, settings?.zhAssist));
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, profile, lessonId, lesson]);

  /* ---------- 音频状态订阅 + 设置同步 ---------- */
  useEffect(() => {
    const unsub = audioManager.subscribe(setAudioState);
    return unsub;
  }, []);
  useEffect(() => {
    audioManager.setVolume(settings?.volume ?? 0.8);
    setSfxEnabled(settings?.sfxEnabled ?? true);
  }, [settings?.volume, settings?.sfxEnabled]);

  /* ---------- 断点写入（切步/切后台） ---------- */
  const persistStep = useCallback(
    (index: number) => {
      if (sessionId && bootRef.current) {
        void saveResumePoint(sessionId, {
          activityIndex: index,
          step: `step_${steps[index]?.kind ?? 'word'}_${steps[index]?.label ?? index}`,
        });
      }
    },
    [sessionId, steps],
  );

  const flushStudyTime = useCallback(async () => {
    const sid = sessionIdRef.current;
    const since = activeSinceRef.current;
    activeSinceRef.current = null;
    if (!sid || since === null) return;
    try {
      await addStudyTime(sid, Date.now() - since);
    } catch (err) {
      console.warn('[player] 学习时长写入失败', err);
    }
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        audioManager.onBackground();
        persistStep(stepIndex);
        void flushStudyTime();
      } else {
        activeSinceRef.current = Date.now();
        if (audioManager.onForeground()) setShowResumeCard(true);
      }
    };
    const onPageHide = () => {
      persistStep(stepIndex);
      void flushStudyTime();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [stepIndex, persistStep, flushStudyTime]);

  /* ---------- 学习计时与休息提醒（7.6 规则 4，每次会话一次） ---------- */
  useEffect(() => {
    const limit = (settings?.studyReminderMinutes ?? 10) * 60_000;
    const timer = setInterval(() => {
      if (!reminderShown && Date.now() - sessionStartRef.current >= limit) {
        setReminderShown(true);
        setShowReminder(true);
      }
    }, 15_000);
    return () => clearInterval(timer);
  }, [settings?.studyReminderMinutes, reminderShown]);

  /* ---------- 离开课程清理 ---------- */
  useEffect(
    () => () => {
      void flushStudyTime();
      audioManager.stop();
    },
    [flushStudyTime],
  );

  if (!ready || !profile || !lesson) {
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

  const step = steps[Math.min(stepIndex, steps.length - 1)];
  const isReviewStep = step.kind === 'review';
  const isActivityStep = step.kind === 'activity';

  const goNext = () => {
    if (stepIndex < steps.length - 1) {
      const next = stepIndex + 1;
      setStepIndex(next);
      persistStep(next);
    }
  };
  const goPrev = () => {
    if (stepIndex > 0) {
      const prev = stepIndex - 1;
      setStepIndex(prev);
      persistStep(prev);
    }
  };

  /** 完成课程：满足 completionCriteria（minActivitiesCompleted）→ 奖励（8.5.1）→ 完成页 */
  const finish = async () => {
    if (finishing) return;
    setFinishing(true);
    try {
      const required = lesson.completionCriteria?.minActivitiesCompleted ?? 0;
      if (completedActs.size < required) {
        show(t('copy.player.finishGate', { n: required }, settings?.zhAssist));
        return;
      }
      // 会话可能尚未初始化完成（慢设备/IndexedDB 异常恢复）：点击时兜底创建，避免静默无响应
      const activeSessionId = sessionId ?? (await ensureSession(profile.id, lesson.lessonId)).id;
      if (!sessionId) {
        setSessionId(activeSessionId);
        sessionIdRef.current = activeSessionId;
      }
      await flushStudyTime();
      playSfx('complete');
      await completeSession(activeSessionId);
      const existing = await db.rewards.where('profileId').equals(profile.id).toArray();
      const before = totalStars(existing);
      const record = awardStar({ profileId: profile.id, reason: 'lesson_complete', objectId: lesson.lessonId, existing });
      if (record) {
        await db.rewards.add(record);
      }
      // 单元完成 +5⭐（8.5.1：该单元全部 lesson 完成，仅首次发放）
      const unit = course.units.find((u) => u.id === lesson.unitId);
      const completedLessons = await db.sessions
        .where('profileId')
        .equals(profile.id)
        .and((s) => s.completed === true)
        .toArray();
      if (unit && unit.lessonIds.every((id) => completedLessons.some((s) => s.lessonId === id))) {
        const updated = await db.rewards.where('profileId').equals(profile.id).toArray();
        const unitRecord = awardStar({ profileId: profile.id, reason: 'unit_complete', objectId: unit.id, existing: updated });
        if (unitRecord) await db.rewards.add(unitRecord);
      }
      const after = totalStars(await db.rewards.where('profileId').equals(profile.id).toArray());
      navigate(`/lesson/${lesson.lessonId}/complete`, { state: { awarded: after - before } });
    } catch (err) {
      console.error('[player] 完成课程失败', err);
      activeSinceRef.current = Date.now();
      show(t('copy.player.finishError', undefined, settings?.zhAssist));
    } finally {
      setFinishing(false);
    }
  };

  const playWord = () => {
    if (step.audioId) void audioManager.play(step.audioId, accent);
  };

  const accentLabel = accent === 'en-GB' ? '英式 en-GB' : '美式 en-US';

  return (
    <div className="screen">
      <AppBar
        title={lesson.title}
        right={
          <>
            <Tag style={{ background: 'var(--orange-100)', color: 'var(--orange-ink)' }}>
              {t('copy.player.step', { i: stepIndex + 1, n: steps.length }, settings?.zhAssist)}
            </Tag>
            <Tag style={{ background: 'var(--blue-100)', color: 'var(--blue-ink)' }}>
              {t('copy.player.accentTag', { accent: accentLabel }, settings?.zhAssist)}
            </Tag>
          </>
        }
      />

      {isActivityStep && step.activity ? (
        <ActivityHost
          key={step.activity.activityId}
          activity={step.activity}
          profileId={profile.id}
          accent={accent}
          zhAssist={settings?.zhAssist ?? 'initial'}
          progress={{ total: steps.length, current: stepIndex }}
          onComplete={() => {
            setCompletedActs((prev) => new Set([...prev, step.activity!.activityId]));
            goNext();
          }}
        />
      ) : (
      <div className="content">
        <div className="player-card">
          <div className="buddy" style={{ left: 26, top: 58 }}>
            <SproutBuddy size={72} />
          </div>
          <div style={{ position: 'absolute', top: 22, right: 26 }}>
            <PillProgress total={steps.length} current={stepIndex} />
          </div>

          {!isReviewStep && step.word && (
            <>
              <div className="word-row">
                <PicFrame emoji={step.word.emoji ?? '🔤'} imageId={step.word.image} className="inline" />
                <div className="word-txt">{step.word.word}</div>
                <button className={`audio-btn ${audioState === 'playing' ? 'playing' : ''}`} onClick={playWord}>
                  🔊 <span>{audioState === 'playing' ? t('copy.player.pause', undefined, settings?.zhAssist) : t('copy.player.listen', undefined, settings?.zhAssist)}</span>
                </button>
              </div>
              <div style={{ fontSize: 19, color: 'var(--ink-500)', fontWeight: 700, marginTop: 0 }}>
                {step.word.meaningZh}
              </div>
            </>
          )}

          {isReviewStep && (
            <>
              <div style={{ fontSize: 32, fontWeight: 800 }}>{t('copy.player.reviewStepTitle', undefined, settings?.zhAssist)}</div>
              <div className="prompt-sub" style={{ margin: '0 0 10px' }}>
                {t('copy.player.reviewStepSub', undefined, settings?.zhAssist)}
              </div>
              <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', justifyContent: 'center' }}>
                {words.map((w) => (
                  <button
                    key={w.id}
                    className="word-card"
                    style={{ minWidth: 170 }}
                    onClick={() => void audioManager.play(w.audio, accent)}
                  >
                    <PicFrame emoji={w.emoji ?? '🔤'} imageId={w.image} className="sm" />
                    <div className="wc-w">🔊 {w.word}</div>
                    <div className="wc-z">{w.meaningZh}</div>
                  </button>
                ))}
              </div>
              {lesson.activities.length > 0 && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                  {lesson.activities.map((a, i) => {
                    const done = completedActs.has(a.activityId);
                    const name = ACTIVITY_TYPE_LABELS[a.gCode] ?? a.type;
                    return done ? (
                      <span key={a.activityId} className="chip" style={{ fontSize: 16, padding: '6px 14px' }}>
                        {t('copy.player.reviewActivityDone', { i: i + 1, name }, settings?.zhAssist)}
                      </span>
                    ) : (
                      <span key={a.activityId} className="tag" style={{ background: 'var(--locked-bg)', color: 'var(--locked-ink)', fontSize: 16 }}>
                        {t('copy.player.reviewActivityTodo', { i: i + 1, name }, settings?.zhAssist)}
                      </span>
                    );
                  })}
                </div>
              )}
              {lesson.completionCriteria.minActivitiesCompleted > 0 && completedActs.size < lesson.completionCriteria.minActivitiesCompleted && (
                <div className="evi" style={{ textAlign: 'center', marginTop: 6 }}>
                  {t('copy.player.reviewGateNote', { n: lesson.completionCriteria.minActivitiesCompleted }, settings?.zhAssist)}
                </div>
              )}
            </>
          )}

          <div className="ctrl-row">
            <div className="ctrl-wrap">
              <button className="ctrl main" onClick={playWord} aria-label={t('copy.player.play', undefined, settings?.zhAssist)}>
                {audioState === 'playing' ? '⏸' : '▶'}
              </button>
              <span>{audioState === 'playing' ? t('copy.player.pause', undefined, settings?.zhAssist) : t('copy.player.play', undefined, settings?.zhAssist)}</span>
            </div>
            <div className="ctrl-wrap">
              <button className="ctrl" onClick={() => audioManager.pause()} aria-label={t('copy.player.pause', undefined, settings?.zhAssist)}>
                ⏸
              </button>
              <span>{t('copy.player.pause', undefined, settings?.zhAssist)}</span>
            </div>
            <div className="ctrl-wrap">
              <button className="ctrl" onClick={() => void audioManager.replay()} aria-label={t('copy.player.replay', undefined, settings?.zhAssist)}>
                ↻
              </button>
              <span>{t('copy.player.replay', undefined, settings?.zhAssist)}</span>
            </div>
            <div className="ctrl-wrap">
              <button
                className={`ctrl ${slow ? 'sel' : ''}`}
                onClick={() => {
                  const next = !slow;
                  setSlow(next);
                  audioManager.setSlowRate(next);
                }}
                aria-pressed={slow}
                aria-label={t('copy.player.slow', undefined, settings?.zhAssist)}
              >
                🐢
              </button>
              <span>{t('copy.player.slow', undefined, settings?.zhAssist)}</span>
            </div>
          </div>

          {audioState !== 'playing' && (
            <div style={{ fontSize: 19, color: 'var(--ink-500)', fontWeight: 700 }}>
              {t('copy.player.clickHint', undefined, settings?.zhAssist)}
            </div>
          )}

          {/* S48 音频状态内联：blocked / error */}
          {audioState === 'blocked' && (
            <div className="hint-band" role="status" style={{ marginBottom: 0 }}>
              <span>🔇 {t('copy.player.blocked', undefined, settings?.zhAssist)}</span>
              <button className="btn ghost sm" style={{ minHeight: 50, padding: '0 18px', fontSize: 18 }} onClick={playWord}>
                ▶ {t('copy.player.play', undefined, settings?.zhAssist)}
              </button>
            </div>
          )}
          {audioState === 'error' && (
            <div className="hint-band" role="status" style={{ marginBottom: 0, background: 'var(--gentle-error-bg)', color: 'var(--danger)' }}>
              <span>📵 {t('copy.player.error', undefined, settings?.zhAssist)}</span>
              <button className="btn sm" style={{ minHeight: 50, padding: '0 18px', fontSize: 18 }} onClick={() => void audioManager.retry()}>
                {t('copy.player.retry', undefined, settings?.zhAssist)}
              </button>
            </div>
          )}
        </div>
      </div>
      )}

      <div className="bottom-bar" style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        {stepIndex > 0 && (
          <Button variant="ghost" size="sm" onClick={goPrev}>
            {t('copy.player.prev', undefined, settings?.zhAssist)}
          </Button>
        )}
        <div style={{ flex: 1 }} />
        {!isActivityStep &&
          (isReviewStep ? (
            <Button onClick={() => void finish()} disabled={finishing}>{t('copy.player.finish', undefined, settings?.zhAssist)}</Button>
          ) : (
            <Button variant="blue" onClick={goNext}>
              {t('copy.player.next', undefined, settings?.zhAssist)}
            </Button>
          ))}
      </div>

      {/* S26 后台返回恢复卡：保持暂停，不自动续播 */}
      {showResumeCard && (
        <div className="overlay" style={{ background: 'rgba(23,58,43,.3)' }}>
          <div className="feedback-card" style={{ minWidth: 0, maxWidth: 640 }}>
            <div className="fb-mascot">
              <SproutBuddy size={84} className="bob" />
            </div>
            <h3 style={{ marginTop: 8 }}>{t('copy.resume.title', { name: profile.nickname }, settings?.zhAssist)}</h3>
            <p style={{ marginBottom: 12 }}>{t('copy.resume.sub', undefined, settings?.zhAssist)}</p>
            <div style={{ background: 'var(--green-050)', borderRadius: 20, padding: '14px 20px', textAlign: 'left', marginBottom: 16 }}>
              <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 4 }}>
                {t('copy.resume.where', { lesson: lesson.title, i: stepIndex + 1, n: steps.length }, settings?.zhAssist)}
              </div>
              <div className="evi" style={{ marginTop: 0 }}>{t('copy.resume.saved', undefined, settings?.zhAssist)}</div>
            </div>
            <div className="row">
              <Button size="sm" onClick={() => setShowResumeCard(false)}>
                {t('copy.resume.continue', undefined, settings?.zhAssist)}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => { setShowResumeCard(false); navigate('/home'); }}>
                {t('copy.complete.home', undefined, settings?.zhAssist)}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 单次学习时长休息提醒（温和、可继续，不锁定） */}
      {showReminder && (
        <Modal onClose={() => setShowReminder(false)} ariaLabel="休息提醒">
          <div className="m-em">🌱</div>
          <h3>{t('copy.player.reminder', { m: settings?.studyReminderMinutes ?? 10 }, settings?.zhAssist)}</h3>
          <div className="row">
            <Button size="sm" onClick={() => setShowReminder(false)}>
              {t('copy.player.reminderContinue', undefined, settings?.zhAssist)}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => { setShowReminder(false); navigate('/home'); }}>
              {t('copy.player.reminderRest', undefined, settings?.zhAssist)}
            </Button>
          </div>
        </Modal>
      )}

    </div>
  );
}
