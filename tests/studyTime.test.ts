import { describe, expect, it } from 'vitest';
import { MAX_LEGACY_SESSION_MINUTES, todayStudyMinutes } from '@/services/plan/studyTime';

const base = {
  startedAt: '2026-12-21T09:00:00+08:00',
  endedAt: null as string | null,
  updatedAt: '2026-12-21T09:00:00+08:00',
};

describe('todayStudyMinutes', () => {
  it('新会话按 studyByDay 精确累计今日时长', () => {
    const now = new Date('2026-12-21T15:00:00+08:00');
    const minutes = todayStudyMinutes(
      [
        { ...base, studyByDay: { '2026-12-21': 8 * 60_000 } },
        { ...base, studyByDay: { '2026-12-21': 4 * 60_000, '2026-12-20': 20 * 60_000 } },
      ],
      now,
    );
    expect(minutes).toBe(12);
  });

  it('已有 studyByDay 但没有今天记录：今日不计时', () => {
    const now = new Date('2026-12-21T15:00:00+08:00');
    const minutes = todayStudyMinutes(
      [{ ...base, startedAt: '2026-12-20T09:00:00+08:00', updatedAt: '2026-12-20T09:30:00+08:00', studyByDay: { '2026-12-20': 30 * 60_000 } }],
      now,
    );
    expect(minutes).toBe(0);
  });

  it('旧数据未完成会话没有可靠结束时间：不计入，避免历史异常数据撑大今日时长', () => {
    const now = new Date('2026-12-21T15:00:00+08:00');
    const minutes = todayStudyMinutes([{ ...base, updatedAt: '2026-12-21T09:10:00+08:00' }], now);
    expect(minutes).toBe(0);
  });

  it('多个旧已完成会话的重叠区间合并，不重复累计', () => {
    const now = new Date('2026-12-21T15:00:00+08:00');
    const minutes = todayStudyMinutes(
      [
        { ...base, startedAt: '2026-12-21T09:00:00+08:00', endedAt: '2026-12-21T09:10:00+08:00', updatedAt: '2026-12-21T09:10:00+08:00' },
        { ...base, startedAt: '2026-12-21T09:05:00+08:00', endedAt: '2026-12-21T09:20:00+08:00', updatedAt: '2026-12-21T09:20:00+08:00' },
      ],
      now,
    );
    expect(minutes).toBe(20);
  });

  it('旧会话单次时长不超过上限', () => {
    const now = new Date('2026-12-21T23:00:00+08:00');
    const minutes = todayStudyMinutes(
      [{ ...base, startedAt: '2026-12-21T08:00:00+08:00', endedAt: '2026-12-21T22:00:00+08:00', updatedAt: '2026-12-21T22:00:00+08:00' }],
      now,
    );
    expect(minutes).toBe(MAX_LEGACY_SESSION_MINUTES);
  });

  it('跨天会话只统计今天重叠的部分', () => {
    const now = new Date('2026-12-21T10:00:00+08:00');
    const minutes = todayStudyMinutes(
      [{ ...base, startedAt: '2026-12-20T23:50:00+08:00', endedAt: '2026-12-21T00:10:00+08:00', updatedAt: '2026-12-21T00:10:00+08:00' }],
      now,
    );
    expect(minutes).toBe(10);
  });

  it('无效时间或空列表返回 0', () => {
    expect(todayStudyMinutes([], new Date())).toBe(0);
    expect(todayStudyMinutes([{ ...base, startedAt: 'bad', updatedAt: 'bad' }], new Date('2026-12-21T10:00:00+08:00'))).toBe(0);
  });
});
