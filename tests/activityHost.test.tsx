/**
 * 互动引擎宿主组件测试（PRD 13.3：每种活动至少 1 条主流程用例）
 * G01 听音寻图主流程：正确 → 证据(独立)；错误 → S13 再试；二次错误 → S47 缩小选项；跳过 → skipped。
 * 证据写入以注入的 writeEvidence 替换（不依赖 IndexedDB）。
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ActivityHost } from '@/features/activities/ActivityHost';
import type { ActivityDefinition } from '@/data/entities';

const act: ActivityDefinition = {
  activityId: 'act-test-01',
  lessonId: 'l-test',
  gCode: 'G01',
  type: 'listen_choose_image',
  difficulty: 1,
  knowledgePointIds: ['kp:word.word_hello'],
  primarySkill: 'listening',
  promptAudio: 'word_hello',
  options: ['img_C01_word_hello_v1', 'img_C01_word_bye_v1', 'img_C01_word_please_v1'],
  answer: 'img_C01_word_hello_v1',
  feedback: { correct: 'Great listening!', retry: 'Listen one more time.' },
  hintSteps: ['replay_prompt', 'narrow_options'],
  config: {},
};

const renderHost = (onComplete = vi.fn(), writeEvidence = vi.fn().mockResolvedValue({})) =>
  render(
    <ActivityHost
      activity={act}
      profileId="p1"
      accent="en-US"
      onComplete={onComplete}
      writeEvidence={writeEvidence}
    />,
  );

afterEach(cleanup);

describe('ActivityHost（G01 主流程）', () => {
  it('首次点击正确选项 → 正确反馈层 + 证据（independent=true）', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    const onComplete = vi.fn();
    renderHost(onComplete, writeEvidence);

    fireEvent.click(screen.getByText('hello'));

    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    const input = writeEvidence.mock.calls[0][0];
    expect(input.evaluation.result).toBe('correct');
    expect(input.evaluation.independent).toBe(true);
    expect(input.answers).toHaveLength(1);
    expect(screen.getByText('Great listening!')).toBeTruthy();
  });

  it('第一次答错 → 再试一次反馈层（S13）；重试答对 → 证据不独立、usedHint', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderHost(vi.fn(), writeEvidence);

    fireEvent.click(screen.getByText('bye'));
    // S13 反馈层展示配置的 feedback.retry 文案（未配置时回退 copy.activity.retry）
    expect(screen.getByText('Listen one more time.')).toBeTruthy();

    fireEvent.click(screen.getByText('再试一次'));
    fireEvent.click(screen.getByText('hello'));

    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    const input = writeEvidence.mock.calls[0][0];
    expect(input.evaluation.independent).toBe(false);
    expect(input.evaluation.usedHint).toBe(true);
    expect(input.answers).toHaveLength(2);
  });

  it('第二次答错 → S47 缩小选项（3→2）+ 可跳过 → 证据 skipped', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    const onComplete = vi.fn();
    renderHost(onComplete, writeEvidence);

    fireEvent.click(screen.getByText('bye'));
    fireEvent.click(screen.getByText('再试一次'));
    fireEvent.click(screen.getByText('bye'));

    // 缩小选项：bye 被移除（它是第一次错选的干扰项之外优先移除的选项——保留答案 hello 与另一干扰项）
    expect(screen.queryByText('bye')).toBeNull();
    expect(screen.getByText('hello')).toBeTruthy();
    expect(screen.getByText('跳过这题')).toBeTruthy();

    fireEvent.click(screen.getByText('跳过这题'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    const input = writeEvidence.mock.calls[0][0];
    expect(input.evaluation.result).toBe('skipped');
    expect(input.evaluation.independent).toBe(false);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});
