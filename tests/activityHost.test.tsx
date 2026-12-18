/**
 * 互动引擎宿主组件测试（PRD 13.3：每种活动至少 1 条主流程用例）
 * G01 听音寻图主流程：正确 → 证据(独立)；错误 → S13 再试；二次错误 → S47 缩小选项；跳过 → skipped。
 * G08 声音拆分主流程：数满 → 独立证据；点超 → 不独立。
 * 证据写入以注入的 writeEvidence 替换（不依赖 IndexedDB）。
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ActivityHost } from '@/features/activities/ActivityHost';
import { ToastProvider } from '@/components/Toast';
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

describe('ActivityHost（G08 声音拆分主流程）', () => {
  const g08Act: ActivityDefinition = {
    activityId: 'act-g08-01',
    lessonId: 'l2-1-4',
    gCode: 'G08',
    type: 'sound_boxes',
    difficulty: 2,
    knowledgePointIds: ['kp:phonemic.segment'],
    primarySkill: 'phonological',
    promptAudio: 'word_sit',
    feedback: { correct: 'You counted the sounds!', retry: 'Listen slowly and count again.' },
    hintSteps: ['replay_prompt', 'narrow_options'],
    config: { targetWord: 'sit', soundCount: 3, phonemeAudioIds: ['letter_s', 'letter_i', 'letter_t'] },
  };

  const renderG08 = (writeEvidence = vi.fn().mockResolvedValue({})) =>
    render(
      <ToastProvider>
        <ActivityHost activity={g08Act} profileId="p1" accent="en-US" onComplete={vi.fn()} writeEvidence={writeEvidence} />
      </ToastProvider>,
    );

  it('数满 3 个音后确认 → 正确反馈层 + 证据独立', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderG08(writeEvidence);

    const tap = screen.getByText('👆 一个音');
    fireEvent.click(tap);
    fireEvent.click(tap);
    fireEvent.click(tap);
    fireEvent.click(screen.getByText('数好了 🌟'));

    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    const input = writeEvidence.mock.calls[0][0];
    expect(input.evaluation.result).toBe('correct');
    expect(input.evaluation.independent).toBe(true);
    expect(screen.getByText('You counted the sounds!')).toBeTruthy();
  });

  it('数少就确认 → 温和提示 + 记录明细；补满后再确认 → 证据不独立', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderG08(writeEvidence);

    const tap = screen.getByText('👆 一个音');
    fireEvent.click(tap);
    fireEvent.click(tap);
    fireEvent.click(screen.getByText('数好了 🌟')); // 只数了 2 个音就确认：recordMistake + 温和提示
    expect(screen.getByText('再慢慢听，好像还有音哦')).toBeTruthy();

    fireEvent.click(tap); // 补上第 3 个音
    fireEvent.click(screen.getByText('数好了 🌟'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    const input = writeEvidence.mock.calls[0][0];
    expect(input.evaluation.result).toBe('correct');
    expect(input.evaluation.independent).toBe(false);
    expect(input.answers.some((a: { result: string }) => a.result === 'incorrect')).toBe(true);
  });
});

describe('ActivityHost（G09 单词配对主流程）', () => {
  const g09Act: ActivityDefinition = {
    activityId: 'act-g09-01',
    lessonId: 'l1-2-8',
    gCode: 'G09',
    type: 'word_match',
    difficulty: 2,
    knowledgePointIds: ['kp:word.word_kid'],
    primarySkill: 'reading',
    feedback: { correct: 'All matched!', retry: 'Try matching again.' },
    hintSteps: ['replay_prompt', 'narrow_options'],
    config: {
      pairs: [
        { image: 'img_C08_word_cat_v1', word: 'cat' },
        { image: 'img_C14_word_kid_v1', word: 'kid' },
      ],
    },
  };

  it('全部配对完成 → 正确反馈层 + 证据独立', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    render(
      <ActivityHost activity={g09Act} profileId="p1" accent="en-US" onComplete={vi.fn()} writeEvidence={writeEvidence} />,
    );

    // 图 → 词 逐一配对（图选项无文字，用词选项定位；图片按钮无文本，通过结构定位不可行，
    // 直接点击两个单词按钮前的图片：按顺序 图1→词1、图2→词2）
    const wordButtons = screen.getAllByText(/^(cat|kid)$/);
    // 图片按钮无文本，按 className opt 中不含文字的按钮顺序点击（先点图再点词）
    const optButtons = document.querySelectorAll('button.opt');
    const imageButtons = Array.from(optButtons).filter((b) => b.querySelector('.o-lbl') === null);
    expect(imageButtons).toHaveLength(2);

    fireEvent.click(imageButtons[0]);
    fireEvent.click(wordButtons[0]);
    fireEvent.click(imageButtons[1]);
    fireEvent.click(wordButtons[1]);

    fireEvent.click(screen.getByText('全部配对完成 🌟'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    const input = writeEvidence.mock.calls[0][0];
    expect(input.evaluation.result).toBe('correct');
    expect(input.evaluation.independent).toBe(true);
    expect(screen.getByText('All matched!')).toBeTruthy();
  });
});
