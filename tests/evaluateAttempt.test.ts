/**
 * 独立作答判定（PRD 5.4.1 / 验收 A39）—— 纯函数单元测试
 * 覆盖：首次即对 / 提示后答对 / 重播答案 / 跳过 / 多场景组合。
 */
import { describe, expect, it } from 'vitest';
import { evaluateAttempt, makeAnswer } from '@/services/progress/evaluateAttempt';

describe('evaluateAttempt（独立作答判定）', () => {
  it('首次提交即正确且未用提示 → independent', () => {
    const r = evaluateAttempt([makeAnswer({ result: 'correct', hintStage: 0 })]);
    expect(r.result).toBe('correct');
    expect(r.independent).toBe(true);
    expect(r.usedHint).toBe(false);
    expect(r.submissions).toBe(1);
  });

  it('第 1 次答错（hintStage 1 重试）后再答对 → 不独立，usedHint', () => {
    const r = evaluateAttempt([
      makeAnswer({ result: 'incorrect', hintStage: 0, submitted: 'cat' }),
      makeAnswer({ result: 'correct', hintStage: 1, usedHint: true, submitted: 'sun' }),
    ]);
    expect(r.result).toBe('correct');
    expect(r.independent).toBe(false);
    expect(r.usedHint).toBe(true);
  });

  it('第 2 次答错（hintStage 2 缩小选项）后答对 → 不独立', () => {
    const r = evaluateAttempt([
      makeAnswer({ result: 'incorrect', hintStage: 0 }),
      makeAnswer({ result: 'incorrect', hintStage: 1, usedHint: true }),
      makeAnswer({ result: 'correct', hintStage: 2, usedHint: true }),
    ]);
    expect(r.result).toBe('correct');
    expect(r.independent).toBe(false);
    expect(r.usedHint).toBe(true);
  });

  it('首次即对但重播了目标词音频（answerReplays>0）→ 不独立', () => {
    const r = evaluateAttempt([makeAnswer({ result: 'correct', hintStage: 0, answerReplays: 1 })]);
    expect(r.independent).toBe(false);
    expect(r.answerReplays).toBe(1);
  });

  it('跳过 → result=skipped、不独立；答错不扣奖励无失败终局', () => {
    const r = evaluateAttempt([
      makeAnswer({ result: 'incorrect', hintStage: 0 }),
      makeAnswer({ result: 'skipped', hintStage: 2, usedHint: true }),
    ]);
    expect(r.result).toBe('skipped');
    expect(r.independent).toBe(false);
  });

  it('空提交（防御）→ skipped', () => {
    const r = evaluateAttempt([]);
    expect(r.result).toBe('skipped');
    expect(r.independent).toBe(false);
  });

  it('hintStage>0 即视为使用提示（即使 usedHint 漏标）', () => {
    const r = evaluateAttempt([
      makeAnswer({ result: 'incorrect', hintStage: 0 }),
      makeAnswer({ result: 'correct', hintStage: 1 }),
    ]);
    expect(r.usedHint).toBe(true);
    expect(r.independent).toBe(false);
  });

  it('answerReplays 累加多次重播', () => {
    const r = evaluateAttempt([
      makeAnswer({ result: 'incorrect', hintStage: 0, answerReplays: 1 }),
      makeAnswer({ result: 'incorrect', hintStage: 1, usedHint: true, answerReplays: 2 }),
      makeAnswer({ result: 'correct', hintStage: 2, usedHint: true }),
    ]);
    expect(r.answerReplays).toBe(3);
  });
});
