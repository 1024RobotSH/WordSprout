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

  it('数多了再确认 → 温和提示且不提前结束；清空重数正确后证据不独立', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderG08(writeEvidence);

    const tap = screen.getByText('👆 一个音');
    fireEvent.click(tap);
    fireEvent.click(tap);
    fireEvent.click(tap);
    fireEvent.click(tap); // 第 4 次点击不会被立刻拦截，由「数好了」统一判定
    expect(writeEvidence).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('数好了 🌟'));
    expect(screen.getByText('没有这么多音哦，再听一听')).toBeTruthy();
    expect(writeEvidence).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('清空'));
    fireEvent.click(tap);
    fireEvent.click(tap);
    fireEvent.click(tap);
    fireEvent.click(screen.getByText('数好了 🌟'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    const input = writeEvidence.mock.calls[0][0];
    expect(input.evaluation.result).toBe('correct');
    expect(input.evaluation.independent).toBe(false);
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

describe('ActivityHost（Phase 6.5 新类型主流程）', () => {
  const renderAct = (activity: ActivityDefinition, writeEvidence = vi.fn().mockResolvedValue({})) =>
    render(
      <ToastProvider>
        <ActivityHost activity={activity} profileId="p1" accent="en-US" onComplete={vi.fn()} writeEvidence={writeEvidence} />
      </ToastProvider>,
    );

  const base = (overrides: Partial<ActivityDefinition>): ActivityDefinition => ({
    activityId: 'act-new-01',
    lessonId: 'l-test',
    gCode: 'G01',
    type: 'listen_choose_image',
    difficulty: 1,
    knowledgePointIds: ['kp:word.word_cat'],
    primarySkill: 'listening',
    feedback: { correct: 'Great!', retry: 'Try again.' },
    hintSteps: ['replay_prompt', 'narrow_options'],
    config: {},
    ...overrides,
  });

  it('G11 听句选场景：点选正确图 → 独立证据', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderAct(
      base({
        gCode: 'G11',
        type: 'listen_choose_scene',
        promptAudio: 'sentence_ship',
        options: ['img_C13_word_ship_v1', 'img_C20_word_shop_v1', 'img_C08_word_fish_v1'],
        answer: 'img_C13_word_ship_v1',
      }),
      writeEvidence,
    );
    fireEvent.click(screen.getByText('ship'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    expect(writeEvidence.mock.calls[0][0].evaluation.independent).toBe(true);
  });

  it('G12 单词寻宝：网格中点中目标 → 独立证据', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderAct(
      base({
        gCode: 'G12',
        type: 'word_hunt',
        options: ['img_C08_word_cat_v1', 'img_C08_word_dog_v1', 'img_C08_word_fish_v1', 'img_C08_word_hen_v1'],
        answer: 'img_C08_word_cat_v1',
      }),
      writeEvidence,
    );
    const opts = document.querySelectorAll('button.opt');
    fireEvent.click(opts[0]); // options[0] = 答案
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    expect(writeEvidence.mock.calls[0][0].evaluation.result).toBe('correct');
  });

  it('G16 翻牌配对：按同一固定种子复刻洗牌，点开两对 → 独立证据', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderAct(
      base({
        gCode: 'G16',
        type: 'match_clear',
        knowledgePointIds: ['kp:word.word_cat'],
        config: { cards: ['img_C08_word_cat_v1', 'img_C08_word_dog_v1'] },
      }),
      writeEvidence,
    );
    // 复刻组件内 seed=7 的 Fisher-Yates，得到牌面顺序
    const ids = ['img_C08_word_cat_v1', 'img_C08_word_dog_v1'];
    const deck = [...ids, ...ids];
    let seed = 7;
    for (let i = deck.length - 1; i > 0; i--) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      const j = Math.floor((seed / 2147483648) * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const cards = document.querySelectorAll('button.opt');
    expect(cards).toHaveLength(4);
    const indexOf = new Map<string, number[]>();
    deck.forEach((v, i) => indexOf.set(v, [...(indexOf.get(v) ?? []), i]));
    for (const positions of indexOf.values()) {
      fireEvent.click(cards[positions[0]]);
      fireEvent.click(cards[positions[1]]);
    }
    fireEvent.click(screen.getByText('全部找到了 🌟'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    const input = writeEvidence.mock.calls[0][0];
    expect(input.evaluation.result).toBe('correct');
    expect(input.evaluation.independent).toBe(true);
  });

  it('G17 分类排序：全部送回正确的家 → 独立证据', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderAct(
      base({
        gCode: 'G17',
        type: 'sort_it',
        knowledgePointIds: ['kp:word.word_cat'],
        config: {
          bins: [
            { key: 'animal', label: '动物', imageIds: ['img_C08_word_cat_v1'] },
            { key: 'food', label: '食物', imageIds: ['img_C10_word_apple_v1'] },
          ],
          mixed: ['img_C08_word_cat_v1', 'img_C10_word_apple_v1'],
        },
      }),
      writeEvidence,
    );
    const imgs = document.querySelectorAll('button.opt');
    fireEvent.click(imgs[0]);
    fireEvent.click(screen.getByText(/动物/));
    fireEvent.click(imgs[1]);
    fireEvent.click(screen.getByText(/食物/));
    fireEvent.click(screen.getByText('都送回家了 🌟'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    expect(writeEvidence.mock.calls[0][0].evaluation.independent).toBe(true);
  });

  it('G19 影子匹配：影子连图片 → 独立证据', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderAct(
      base({
        gCode: 'G19',
        type: 'shadow_match',
        knowledgePointIds: ['kp:word.word_cat'],
        config: {
          pairs: [
            { image: 'img_C08_word_cat_v1', word: 'cat' },
            { image: 'img_C08_word_dog_v1', word: 'dog' },
          ],
        },
      }),
      writeEvidence,
    );
    const opts = document.querySelectorAll('button.opt');
    expect(opts).toHaveLength(4); // 2 影子 + 2 图片
    fireEvent.click(opts[0]);
    fireEvent.click(opts[2]);
    fireEvent.click(opts[1]);
    fireEvent.click(opts[3]);
    fireEvent.click(screen.getByText('全部配对完成 🌟'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    expect(writeEvidence.mock.calls[0][0].evaluation.independent).toBe(true);
  });

  it('G20 气球拼词：按序点气球拼出 sit → 独立证据', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderAct(
      base({
        gCode: 'G20',
        type: 'balloon_spell',
        knowledgePointIds: ['kp:phonics.cvc'],
        primarySkill: 'phonics',
        config: { targetWord: 'sit', graphemes: ['s', 'i', 't'], distractors: ['p'] },
      }),
      writeEvidence,
    );
    fireEvent.click(screen.getByText('s'));
    fireEvent.click(screen.getByText('i'));
    fireEvent.click(screen.getByText('t'));
    fireEvent.click(screen.getByText('拼好了 🌟'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    expect(writeEvidence.mock.calls[0][0].evaluation.independent).toBe(true);
  });

  it('G10 看图说话：跟读完成 → 口语练习证据（不参与自动掌握）', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderAct(
      base({
        gCode: 'G10',
        type: 'look_speak',
        knowledgePointIds: ['kp:speak.greeting'],
        primarySkill: 'speaking',
        promptAudio: 'word_hello',
        config: { targetWord: 'hello' },
      }),
      writeEvidence,
    );
    fireEvent.click(screen.getByText('我说完啦 🌟'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    const input = writeEvidence.mock.calls[0][0];
    expect(input.evaluation.result).toBe('correct');
    expect(input.activity.primarySkill).toBe('speaking');
  });

  it('G23 字母描画：描完确认 → 练习证据（不判对错）', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderAct(
      base({
        gCode: 'G23',
        type: 'letter_trace',
        knowledgePointIds: ['kp:letter.s.form'],
        primarySkill: 'phonics',
        config: { letter: 'S' },
      }),
      writeEvidence,
    );
    fireEvent.click(screen.getByText('描好啦 🌟'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    expect(writeEvidence.mock.calls[0][0].evaluation.result).toBe('correct');
  });
});

describe('ActivityHost（P0 补齐题型主流程）', () => {
  const renderAct = (activity: ActivityDefinition, writeEvidence = vi.fn().mockResolvedValue({})) =>
    render(
      <ToastProvider>
        <ActivityHost activity={activity} profileId="p1" accent="en-US" onComplete={vi.fn()} writeEvidence={writeEvidence} />
      </ToastProvider>,
    );

  const base = (overrides: Partial<ActivityDefinition>): ActivityDefinition => ({
    activityId: 'act-p0-01',
    lessonId: 'l-test',
    gCode: 'G13',
    type: 'spot_difference',
    difficulty: 2,
    knowledgePointIds: ['kp:word.word_cat'],
    primarySkill: 'listening',
    feedback: { correct: 'Great!', retry: 'Try again.' },
    hintSteps: ['replay_prompt', 'narrow_options'],
    config: {},
    ...overrides,
  });

  it('G13 找不同：点中右图不同项 → 独立证据', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderAct(
      base({
        config: { left: ['🐱', '🐶', '🐟'], right: ['🐱', '🐰', '🐟'], diffs: [1] },
      }),
      writeEvidence,
    );
    const rightItems = document.querySelectorAll('button.g13-item');
    fireEvent.click(rightItems[1]);
    fireEvent.click(screen.getByText('全部找到了 🌟'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    expect(writeEvidence.mock.calls[0][0].evaluation.independent).toBe(true);
  });

  it('G14 故事排序：按正确顺序点完 → 独立证据', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderAct(
      base({
        gCode: 'G14',
        type: 'story_sequence',
        primarySkill: 'reading',
        config: {
          storyAudio: 'story_g14_l3_1_1',
          story: [
            { emoji: '🥚', text: 'An egg rests in the nest.' },
            { emoji: '🐣', text: 'A chick pecks out of the egg.' },
            { emoji: '🐔', text: 'The chick grows into a hen.' },
          ],
          tiles: [
            { emoji: '🥚', label: 'egg', order: 1 },
            { emoji: '🐣', label: 'chick', order: 2 },
            { emoji: '🐔', label: 'hen', order: 3 },
          ],
        },
      }),
      writeEvidence,
    );
    expect(screen.getByText(/An egg rests in the nest/)).toBeTruthy();
    expect(screen.getByText(/听故事/)).toBeTruthy();
    const optionLabels = Array.from(document.querySelectorAll('button.opt')).map((b) =>
      ['egg', 'chick', 'hen'].find((l) => (b.textContent ?? '').includes(l)),
    );
    expect(optionLabels).not.toEqual(['egg', 'chick', 'hen']);
    for (const label of ['egg', 'chick', 'hen']) {
      const btn = Array.from(document.querySelectorAll('button.opt')).find(
        (b) => !(b as HTMLButtonElement).disabled && (b.textContent ?? '').includes(label),
      );
      if (btn) fireEvent.click(btn);
    }
    fireEvent.click(screen.getByText('排好啦 🌟'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    expect(writeEvidence.mock.calls[0][0].evaluation.independent).toBe(true);
  });

  it('G15 绘本阅读：翻页读完 → 独立证据', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderAct(
      base({
        gCode: 'G15',
        type: 'story_explorer',
        primarySkill: 'reading',
        config: { pages: [{ emoji: '📖', text: 'A cat sat.' }] },
      }),
      writeEvidence,
    );
    expect(screen.getByText(/听这一页/)).toBeTruthy();
    fireEvent.click(screen.getByText('我读完啦 🌟'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    expect(writeEvidence.mock.calls[0][0].evaluation.independent).toBe(true);
  });

  it('G18 单词寻宝进阶：找齐全部目标 → 独立证据', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderAct(
      base({
        gCode: 'G18',
        type: 'word_hunt_plus',
        config: {
          targets: ['img_C08_word_cat_v1', 'img_C08_word_dog_v1'],
          options: ['img_C08_word_cat_v1', 'img_C08_word_dog_v1', 'img_C08_word_fish_v1'],
        },
      }),
      writeEvidence,
    );
    // 明确展示要寻找的目标词，避免孩子不知道要找什么
    expect(screen.getByText('cat')).toBeTruthy();
    expect(screen.getByText('dog')).toBeTruthy();
    const opts = document.querySelectorAll('button.opt');
    fireEvent.click(opts[0]);
    fireEvent.click(opts[1]);
    fireEvent.click(screen.getByText('全部找到了 🌟'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    expect(writeEvidence.mock.calls[0][0].evaluation.independent).toBe(true);
  });

  it('G21 单词接龙：选出可接的词 → 独立证据', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderAct(
      base({
        gCode: 'G21',
        type: 'word_chain',
        primarySkill: 'phonological',
        config: { startWord: 'cat', validNext: ['ant'], distractors: ['dog'] },
      }),
      writeEvidence,
    );
    fireEvent.click(screen.getByText('ant'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    expect(writeEvidence.mock.calls[0][0].evaluation.independent).toBe(true);
  });

  it('G22 情景角色扮演：选出恰当表达 → 独立证据', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    renderAct(
      base({
        gCode: 'G22',
        type: 'role_play',
        primarySkill: 'speaking',
        knowledgePointIds: ['kp:speak.greeting'],
        options: ['Hello!', 'Goodbye!'],
        answer: 'Hello!',
        config: { sceneEmoji: '👋', sceneText: 'A friend says hi to you.' },
      }),
      writeEvidence,
    );
    fireEvent.click(screen.getByText('Hello!'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(1));
    expect(writeEvidence.mock.calls[0][0].evaluation.independent).toBe(true);
  });
});

describe('ActivityHost（连续活动切换）', () => {
  const act2: ActivityDefinition = {
    activityId: 'act-test-02',
    lessonId: 'l-test',
    gCode: 'G02',
    type: 'look_choose_word',
    difficulty: 1,
    knowledgePointIds: ['kp:word.word_bye'],
    primarySkill: 'reading',
    promptImage: 'img_C01_word_bye_v1',
    options: ['bye', 'hello', 'please'],
    answer: 'bye',
    feedback: { correct: 'You found it!', retry: 'Try again.' },
    hintSteps: ['replay_prompt', 'narrow_options'],
    config: {},
  };

  it('切到下一题（key 变化）后正确反馈层不残留，答案记录从零开始', async () => {
    const writeEvidence = vi.fn().mockResolvedValue({});
    const onComplete = vi.fn();
    const { rerender } = render(
      <ActivityHost key={act.activityId} activity={act} profileId="p1" accent="en-US" onComplete={onComplete} writeEvidence={writeEvidence} />,
    );

    fireEvent.click(screen.getByText('hello'));
    await waitFor(() => expect(screen.getByText('Great listening!')).toBeTruthy());

    // 模拟播放器/复习中心切到下一题：宿主以新 key 重新挂载
    rerender(
      <ActivityHost key={act2.activityId} activity={act2} profileId="p1" accent="en-US" onComplete={onComplete} writeEvidence={writeEvidence} />,
    );
    expect(screen.queryByText('Great listening!')).toBeNull();
    expect(screen.queryByText('You found it!')).toBeNull();

    fireEvent.click(screen.getByText('bye'));
    await waitFor(() => expect(writeEvidence).toHaveBeenCalledTimes(2));
    const second = writeEvidence.mock.calls[1][0];
    expect(second.activity.activityId).toBe('act-test-02');
    expect(second.answers).toHaveLength(1);
    expect(second.evaluation.independent).toBe(true);
  });
});
