/**
 * ActivityHost —— 互动引擎宿主（PRD 10.3 ActivitySession / 5.4 反馈规则 / 5.4.1 提示分级）
 * 管理单个活动（本题阶段为单题）：hintStage 0/1/2、作答明细、反馈层（S11 正确 / S13 再试 /
 * S47 第二次提示内联）、独立作答判定（evaluateAttempt）、证据三时刻落盘。
 */
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui';
import { SproutBuddy } from '@/components/SproutBuddy';
import { t } from '@/services/copy';
import { audioManager } from '@/services/audio/AudioManager';
import { evaluateAttempt, makeAnswer } from '@/services/progress/evaluateAttempt';
import { writeActivityEvidence } from '@/services/progress/evidenceService';
import { getVocabularyByImage, getVocabularyByWord } from '@/services/courseData';
import type { Accent, ActivityDefinition, AnswerRecord, Difficulty, ZhAssist } from '@/data/entities';
import { ActivityRenderer } from './ActivityRenderer';

export type ActivityPhase = 'answering' | 'correct' | 'retry' | 'hint2';

export interface ActivityHostApi {
  phase: ActivityPhase;
  hintStage: number;
  /** 当前档案口音（音频解析） */
  accent: Accent;
  /** 中文辅助档位（文案语言） */
  zhAssist: ZhAssist;
  /** hint2 时被移除的错误选项值（缩小选项 3→2） */
  excludedValue: string | null;
  /** 播放题面音频（不计入提示与 answerReplays） */
  playPrompt: () => void;
  /** 选择类活动：提交一个选项（宿主判定对错） */
  choose: (value: string) => void;
  /** 配对/拼词类：记录一次错误操作（不结束题目） */
  recordMistake: (value: string) => void;
  /** 配对/拼词类：全部完成，提交最终正确结果 */
  confirmCorrect: () => void;
  /** 跳过（hint2 阶段可用） */
  skip: () => void;
}

interface ActivityHostProps {
  activity: ActivityDefinition;
  /** 当前档案 ID（证据写入） */
  profileId: string;
  /** 当前档案口音（音频解析） */
  accent: Accent;
  /** 中文辅助档位（文案语言） */
  zhAssist?: ZhAssist;
  /** 活动结束（正确确认继续 / 跳过）后回调 → 进入下一课程步骤 */
  onComplete: () => void;
  /** 课程步骤进度（步骤条展示；活动内不显示时可不传） */
  progress?: { total: number; current: number };
  /** 测试注入：证据写入替换 */
  writeEvidence?: typeof writeActivityEvidence;
}

export function ActivityHost({
  activity,
  profileId,
  accent,
  zhAssist = 'initial',
  onComplete,
  progress,
  writeEvidence = writeActivityEvidence,
}: ActivityHostProps) {
  const [phase, setPhase] = useState<ActivityPhase>('answering');
  const [excludedValue, setExcludedValue] = useState<string | null>(null);
  const answersRef = useRef<AnswerRecord[]>([]);
  const startedAtRef = useRef<string>(new Date().toISOString());
  const replayCountRef = useRef(0);

  const hintStage = answersRef.current.filter((a) => a.result === 'incorrect').length;

  const target = useMemo(() => resolveTarget(activity), [activity]);

  /** 播放题面音频：允许随时重播，不计提示、不计 answerReplays（5.4.1） */
  const playPrompt = useCallback(() => {
    if (activity.promptAudio) void audioManager.play(activity.promptAudio, accent);
  }, [activity.promptAudio, accent]);

  /** 播放目标词/答案音频：计入 answerReplays（独立判定口径） */
  const playAnswerAudio = useCallback(() => {
    const audioId = target.audioId ?? activity.promptAudio;
    if (!audioId) return;
    replayCountRef.current += 1;
    void audioManager.play(audioId, accent);
  }, [target.audioId, activity.promptAudio, accent]);

  const pushAnswer = useCallback(
    (result: AnswerRecord['result'], value: string, opts: { usedHint?: boolean; answerReplays?: number } = {}) => {
      const wrongCount = answersRef.current.filter((a) => a.result === 'incorrect').length;
      const rec = makeAnswer({
        questionIndex: 0,
        submitted: value,
        result,
        hintStage: wrongCount,
        usedHint: wrongCount > 0 || opts.usedHint === true,
        answerReplays: opts.answerReplays ?? 0,
        elapsedMs: Date.now() - Date.parse(startedAtRef.current),
      });
      answersRef.current = [...answersRef.current, rec];
      return rec;
    },
    [],
  );

  /** 证据落盘（5.4.1 三时刻之一），随后进入正确反馈层 */
  const resolveQuestion = useCallback(
    async (answers: AnswerRecord[]) => {
      const evaluation = evaluateAttempt(answers);
      await writeEvidence({
        profileId,
        activity,
        answers,
        evaluation: {
          result: evaluation.result,
          independent: evaluation.independent,
          usedHint: evaluation.usedHint,
        },
        startedAt: startedAtRef.current,
      });
      if (evaluation.result === 'skipped') {
        onComplete();
      } else {
        setPhase('correct');
      }
    },
    [profileId, activity, writeEvidence, onComplete],
  );

  /** 选择类：判定对错；正确 → 证据+正确层；第 1 次错 → S13；第 2 次错 → S47 缩小选项 */
  const choose = useCallback(
    (value: string) => {
      const isCorrect = value === activity.answer;
      if (isCorrect) {
        const answers = [...answersRef.current, pushAnswer('correct', value)];
        void resolveQuestion(answers);
        return;
      }
      const answers = [...answersRef.current, pushAnswer('incorrect', value)];
      if (answers.filter((a) => a.result === 'incorrect').length === 1) {
        setPhase('retry');
      } else {
        // 第 2 次答错：缩小选项（优先移除刚点错的选项，保留答案与一个干扰项）
        const wrongOption =
          activity.options?.find((o) => o === value && o !== activity.answer) ??
          activity.options?.find((o) => o !== activity.answer);
        if (wrongOption) setExcludedValue(wrongOption);
        setPhase('hint2');
      }
    },
    [activity.answer, activity.options, pushAnswer, resolveQuestion],
  );

  /** 配对/拼词类：错误操作记录明细但不结束题目（不弹反馈层，温和提示由组件自身呈现） */
  const recordMistake = useCallback(
    (value: string) => {
      answersRef.current = [...answersRef.current, pushAnswer('incorrect', value)];
    },
    [pushAnswer],
  );

  /** 配对/拼词类：全部完成 → 提交最终正确结果 */
  const confirmCorrect = useCallback(() => {
    const answers = [...answersRef.current, pushAnswer('correct', '')];
    void resolveQuestion(answers);
  }, [pushAnswer, resolveQuestion]);

  const skip = useCallback(() => {
    const answers = [...answersRef.current, pushAnswer('skipped', '')];
    void resolveQuestion(answers);
  }, [pushAnswer, resolveQuestion]);

  const api: ActivityHostApi = {
    phase,
    hintStage,
    accent,
    zhAssist,
    excludedValue,
    playPrompt,
    choose,
    recordMistake,
    confirmCorrect,
    skip,
  };

  return (
    <div className="content activity-content" style={{ display: 'flex', flexDirection: 'column' }}>
      <div className="act-head">
        <div className="tag" style={{ background: 'var(--green-100)', color: 'var(--green-700)' }}>
          {t('copy.activity.practice', undefined, zhAssist)}
        </div>
        {progress && (
          <div className="pill-progress" aria-hidden="true">
            {Array.from({ length: progress.total }, (_, i) => (
              <i key={i} className={i < progress.current ? 'on' : i === progress.current ? 'cur' : ''} />
            ))}
          </div>
        )}
        <div className="grow" style={{ flex: 1 }} />
        <span className="tag" style={{ background: 'var(--orange-100)', color: 'var(--orange-ink)' }}>
          {difficultyLabel(activity.difficulty, zhAssist)}
        </span>
      </div>

      <ActivityRenderer activity={activity} api={api} target={target} />

      {/* S47 第二次提示（hintStage 2）内联示范带 */}
      {phase === 'hint2' && (
        <div className="hint-band" role="status" style={{ margin: '10px 0 0' }}>
          <span>🌱 {t('copy.activity.hint2', { word: target.word ?? '—' }, zhAssist)}</span>
          <Button variant="ghost" size="sm" style={{ minHeight: 50, padding: '0 18px', fontSize: 18 }} onClick={playAnswerAudio}>
            🔊 {t('copy.activity.listenAgain', undefined, zhAssist)}
          </Button>
          <Button variant="ghost" size="sm" style={{ minHeight: 50, padding: '0 18px', fontSize: 18 }} onClick={skip}>
            {t('copy.activity.skip', undefined, zhAssist)}
          </Button>
        </div>
      )}

      {/* S11 正确反馈层 */}
      {phase === 'correct' && (
        <div className="overlay" style={{ background: 'rgba(23,58,43,.3)' }}>
          <div className="feedback-card ok">
            <div className="fb-mascot">
              <SproutBuddy size={84} className="bob" />
            </div>
            <div className="fb-em">🌟🎉</div>
            <h3 style={{ color: 'var(--green-700)' }}>
              {activity.feedback.correct || t('copy.activity.correct', undefined, zhAssist)}
            </h3>
            <p>
              {target.word ? t('copy.activity.found', { word: `${target.emoji ?? ''} ${target.word}` }, zhAssist) : ''}
            </p>
            <div className="row">
              <Button variant="ghost" size="sm" onClick={playAnswerAudio}>
                🔊 {t('copy.activity.listenAgain', undefined, zhAssist)}
              </Button>
              <Button size="sm" onClick={onComplete}>
                {t('copy.activity.continue', undefined, zhAssist)}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* S13 再试一次（hintStage 1） */}
      {phase === 'retry' && (
        <div className="overlay" style={{ background: 'rgba(23,58,43,.3)' }}>
          <div className="feedback-card">
            <div className="fb-mascot">
              <SproutBuddy size={80} />
            </div>
            <div className="fb-em">🤔💪</div>
            <h3>{activity.feedback.retry || t('copy.activity.retry', undefined, zhAssist)}</h3>
            <p>{t('copy.activity.retrySub', undefined, zhAssist)}</p>
            <div className="row">
              <Button variant="ghost" size="sm" onClick={playPrompt}>
                🔊 {t('copy.activity.replayPrompt', undefined, zhAssist)}
              </Button>
              <Button size="sm" onClick={() => setPhase('answering')}>
                {t('copy.activity.tryAgain', undefined, zhAssist)}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- 目标解析（展示与音频用） ---------- */

export interface ActivityTarget {
  word: string | null;
  emoji: string | null;
  /** 目标词音频 ID（再听按钮） */
  audioId: string | null;
  /** G01 的目标图 ID */
  imageId: string | null;
  /** G02 的题面图 ID */
  promptImageId: string | null;
}

export function resolveTarget(activity: ActivityDefinition): ActivityTarget {
  // G01 / G05（押韵）/ G06（首音-图片形态）/ G11（听句选场景）/ G12（寻宝）：answer 为图片 ID → 由词图反查词汇
  if (
    (activity.type === 'listen_choose_image' || activity.type === 'rhyme_detective' || activity.type === 'first_sound' ||
      activity.type === 'listen_choose_scene' || activity.type === 'word_hunt') &&
    activity.answer?.startsWith('img_')
  ) {
    const vocab = getVocabularyByImage(activity.answer);
    return { word: vocab?.word ?? null, emoji: vocab?.emoji ?? null, audioId: vocab?.audio ?? null, imageId: activity.answer, promptImageId: null };
  }
  // G02：answer 为单词；题面图 promptImage
  if (activity.type === 'look_choose_word') {
    const vocab = getVocabularyByWord(activity.answer ?? '');
    return {
      word: vocab?.word ?? activity.answer ?? null,
      emoji: vocab?.emoji ?? null,
      audioId: vocab?.audio ?? null,
      imageId: null,
      promptImageId: activity.promptImage ?? null,
    };
  }
  // G07 / G08 / G20：targetWord
  if (activity.type === 'word_builder' || activity.type === 'sound_boxes' || activity.type === 'balloon_spell') {
    const target = String(activity.config.targetWord ?? '');
    const vocab = getVocabularyByWord(target);
    return { word: target, emoji: vocab?.emoji ?? null, audioId: vocab?.audio ?? null, imageId: null, promptImageId: null };
  }
  // G10 看图说话：targetWord（或 promptImage 反查）
  if (activity.type === 'look_speak') {
    const target = String(activity.config.targetWord ?? '');
    const vocab = getVocabularyByWord(target);
    return { word: vocab?.word ?? (target || null), emoji: vocab?.emoji ?? null, audioId: vocab?.audio ?? activity.promptAudio ?? null, imageId: null, promptImageId: null };
  }
  // G09 / G19（影子）：配对组的第一对（正确反馈层展示用）
  if (activity.type === 'word_match' || activity.type === 'shadow_match') {
    const first = (activity.config.pairs as { image?: string; word?: string }[] | undefined)?.[0];
    const word = first?.word ?? null;
    const vocab = word ? getVocabularyByWord(word) : undefined;
    return { word, emoji: vocab?.emoji ?? null, audioId: vocab?.audio ?? null, imageId: first?.image ?? null, promptImageId: null };
  }
  // G16 翻牌：首张卡图
  if (activity.type === 'match_clear') {
    const cards = (activity.config.cards as string[] | undefined) ?? [];
    const vocab = cards.length > 0 ? getVocabularyByImage(cards[0]) : undefined;
    return { word: vocab?.word ?? null, emoji: vocab?.emoji ?? null, audioId: vocab?.audio ?? null, imageId: cards[0] ?? null, promptImageId: null };
  }
  // G23 描画：字母本身
  if (activity.type === 'letter_trace') {
    const letter = String(activity.config.letter ?? '');
    return { word: letter || null, emoji: null, audioId: activity.promptAudio ?? null, imageId: null, promptImageId: null };
  }
  return { word: null, emoji: null, audioId: activity.promptAudio ?? null, imageId: null, promptImageId: null };
}

/** 难度标签（5.2.1：1 感知辨识 – 5 综合表达） */
function difficultyLabel(d: Difficulty, zhAssist: 'off' | 'initial' | 'always' | undefined): string {
  const labels = zhAssist === 'off' ? ['Warm-up', 'Match', 'Combine', 'Transfer', 'Express'] : ['感知辨识', '直接匹配', '组合应用', '迁移应用', '综合表达'];
  return labels[d - 1] ?? `难度 ${d}`;
}

export type ActivityHostChildren = (api: ActivityHostApi) => ReactNode;
