/**
 * 独立作答判定（PRD 5.4.1 —— 纯函数，可单元测试，先测试后接入 UI）
 *
 * 提示分级：
 * - hintStage 0：题目首次呈现，正常作答；允许点击题面音频（不计入提示）
 * - hintStage 1：第 1 次答错 → 轻提示（重播题面、突出目标区域），usedHint = true
 * - hintStage 2：第 2 次答错 → 示范或缩小选项，仍允许重试，usedHint = true
 *
 * 独立正确 = result === "correct" && usedHint === false && answerReplays === 0 && 首次提交即正确。
 * answerReplays 指播放含正确答案/目标词的音频次数（如“再听”目标词）；重播题面指令音频不算。
 * 答错不扣奖励、不设失败终局；跳过记为 result: "skipped"、independent: false。
 */
import type { AnswerRecord, AttemptResult } from '@/data/entities';

export interface AttemptEvaluation {
  result: AttemptResult;
  independent: boolean;
  usedHint: boolean;
  answerReplays: number;
  /** 提交总数（含错误尝试与最终提交） */
  submissions: number;
}

/**
 * @param answers 本题每次提交明细（含 hintStage、是否重播答案音频、耗时），按时间顺序
 */
export function evaluateAttempt(answers: readonly AnswerRecord[]): AttemptEvaluation {
  const answerReplays = answers.reduce((sum, a) => sum + (a.answerReplays ?? 0), 0);
  const usedHint = answers.some((a) => a.usedHint || a.hintStage > 0);
  const last = answers[answers.length - 1];
  const result: AttemptResult = last?.result ?? 'skipped';

  const independent =
    result === 'correct' &&
    !usedHint &&
    answerReplays === 0 &&
    answers.length === 1 && // 首次提交即正确：只有一次提交
    answers[0].result === 'correct' &&
    answers[0].hintStage === 0;

  return { result, independent, usedHint, answerReplays, submissions: answers.length };
}

/** 便捷：构造一次提交明细 */
export function makeAnswer(partial: Partial<AnswerRecord> & Pick<AnswerRecord, 'result'>): AnswerRecord {
  const { result, ...rest } = partial;
  return {
    questionIndex: 0,
    submitted: '',
    result,
    hintStage: 0,
    usedHint: false,
    answerReplays: 0,
    elapsedMs: 0,
    ...rest,
  };
}
