import { describe, expect, it } from 'vitest';
import { MAX_LEGACY_SESSION_MINUTES, todayStudyMinutes } from '@/services/plan/studyTime';

/** 用本地时间构造日期，避免测试依赖运行环境的时区（CI 为 UTC，本地为 Asia/Shanghai） */
const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min);
const iso = (y: number, m: number, d: number, h: number, min = 0) => at(y, m, d, h, min).toISOString();
const dayKey = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

const base = {
  startedAt: iso(2026, 12, 21, 9),
  endedAt: null as string | null,
  updatedAt: iso(2026, 12, 21, 9),
};

describe('todayStudyMinutes', () => {
  it('新会话按 studyByDay 精确累计今日时长', () => {
    const now = at(2026, 12, 21, 15);
    const minutes = todayStudyMinutes(
      [
        { ...base, studyByDay: { [dayKey(2026, 12, 21)]: 8 * 60_000 } },
        { ...base, studyByDay: { [dayKey(2026, 12, 21)]: 4 * 60_000, [dayKey(2026, 12, 20)]: 20 * 60_000 } },
      ],
      now,
    );
    expect(minutes).toBe(12);
  });

  it('已有 studyByDay 但没有今天记录：今日不计时', () => {
    const now = at(2026, 12, 21, 15);
    const minutes = todayStudyMinutes(
      [
        {
          ...base,
          startedAt: iso(2026, 12, 20, 9),
          updatedAt: iso(2026, 12, 20, 9, 30),
          studyByDay: { [dayKey(2026, 12, 20)]: 30 * 60_000 },
        },
      ],
      now,
    );
    expect(minutes).toBe(0);
  });

  it('旧数据未完成会话没有可靠结束时间：不计入，避免历史异常数据撑大今日时长', () => {
    const now = at(2026, 12, 21, 15);
    const minutes = todayStudyMinutes([{ ...base, updatedAt: iso(2026, 12, 21, 9, 10) }], now);
    expect(minutes).toBe(0);
  });

  it('多个旧已完成会话的重叠区间合并，不重复累计', () => {
    const now = at(2026, 12, 21, 15);
    const minutes = todayStudyMinutes(
      [
        {
          ...base,
          startedAt: iso(2026, 12, 21, 9),
          endedAt: iso(2026, 12, 21, 9, 10),
          updatedAt: iso(2026, 12, 21, 9, 10),
        },
        {
          ...base,
          startedAt: iso(2026, 12, 21, 9, 5),
          endedAt: iso(2026, 12, 21, 9, 20),
          updatedAt: iso(2026, 12, 21, 9, 20),
        },
      ],
      now,
    );
    expect(minutes).toBe(20);
  });

  it('旧会话单次时长不超过上限', () => {
    const now = at(2026, 12, 21, 23);
    const minutes = todayStudyMinutes(
      [
        {
          ...base,
          startedAt: iso(2026, 12, 21, 8),
          endedAt: iso(2026, 12, 21, 22),
          updatedAt: iso(2026, 12, 21, 22),
        },
      ],
      now,
    );
    expect(minutes).toBe(MAX_LEGACY_SESSION_MINUTES);
  });

  it('跨天会话只统计今天重叠的部分', () => {
    const now = at(2026, 12, 21, 10);
    const minutes = todayStudyMinutes(
      [
        {
          ...base,
          startedAt: iso(2026, 12, 20, 23, 50),
          endedAt: iso(2026, 12, 21, 0, 10),
          updatedAt: iso(2026, 12, 21, 0, 10),
        },
      ],
      now,
    );
    expect(minutes).toBe(10);
  });

  it('无效时间或空列表返回 0', () => {
    expect(todayStudyMinutes([], at(2026, 12, 21, 10))).toBe(0);
    expect(todayStudyMinutes([{ ...base, startedAt: 'bad', updatedAt: 'bad' }], at(2026, 12, 21, 10))).toBe(0);
  });
});
