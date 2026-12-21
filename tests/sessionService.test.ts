import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LearningSession } from '@/data/entities';

const state = vi.hoisted(() => ({
  rows: [] as LearningSession[],
  addDelayMs: 0,
  addCalls: 0,
}));

vi.mock('@/services/storage/db', () => {
  const sessions = {
    where: () => ({
      equals: (profileId: string) => ({
        and: (predicate: (s: LearningSession) => boolean) => ({
          toArray: async () => state.rows.filter((s) => s.profileId === profileId && predicate(s)),
        }),
      }),
    }),
    add: async (session: LearningSession) => {
      state.addCalls += 1;
      if (state.addDelayMs > 0) await new Promise((resolve) => setTimeout(resolve, state.addDelayMs));
      if (state.rows.some((row) => row.id === session.id)) {
        const err = new Error('Key already exists in the object store.');
        err.name = 'ConstraintError';
        throw err;
      }
      state.rows.push(session);
    },
  };
  return { db: { sessions } };
});

import { ensureSession } from '@/services/session/sessionService';

describe('ensureSession', () => {
  beforeEach(() => {
    state.rows = [];
    state.addDelayMs = 0;
    state.addCalls = 0;
  });

  it('并发初始化同一课程只创建一个会话（避免 StrictMode 双执行撞主键）', async () => {
    state.addDelayMs = 5;
    const [a, b] = await Promise.all([
      ensureSession('profile_1', 'l1-1-2'),
      ensureSession('profile_1', 'l1-1-2'),
    ]);
    expect(a.id).toBe(b.id);
    expect(state.rows).toHaveLength(1);
    expect(state.addCalls).toBe(1);
  });

  it('同一课程已有未完成会话时直接复用', async () => {
    const first = await ensureSession('profile_1', 'l1-1-2');
    const second = await ensureSession('profile_1', 'l1-1-2');
    expect(second.id).toBe(first.id);
    expect(state.addCalls).toBe(1);
  });

  it('不同课程分别创建独立会话', async () => {
    const a = await ensureSession('profile_1', 'l1-1-2');
    const b = await ensureSession('profile_1', 'l1-1-3');
    expect(a.id).not.toBe(b.id);
    expect(state.rows).toHaveLength(2);
  });
});
