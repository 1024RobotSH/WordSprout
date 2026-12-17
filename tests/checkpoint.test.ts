/**
 * 掌握检查点判定（PRD 8.2.1 规则 4 / 验收 A38）—— 纯函数单元测试
 */
import { describe, expect, it } from 'vitest';
import { checkCheckpoint, CHECKPOINT_PASS_RATIO, isCheckpointLevel } from '@/services/progress/checkpoint';

const KPS = ['kp:word.a', 'kp:word.b', 'kp:word.c', 'kp:word.d', 'kp:word.e', 'kp:word.f', 'kp:word.g', 'kp:word.h', 'kp:word.i', 'kp:word.j'];

describe('checkCheckpoint（≥80% 达到初步掌握即通过）', () => {
  it('空检查点集合视为通过（骨架阶段）', () => {
    expect(checkCheckpoint([], [])).toEqual({ passed: true, ratio: 1, weakIds: [] });
  });

  it('全部 emerging 通过', () => {
    const result = checkCheckpoint(
      KPS.map((id) => ({ knowledgePointId: id, level: 'emerging' as const })),
      KPS,
    );
    expect(result.passed).toBe(true);
    expect(result.ratio).toBe(1);
    expect(result.weakIds).toEqual([]);
  });

  it('80% 恰好通过（10 个中 8 个达标）', () => {
    const states = KPS.map((id, i) => ({
      knowledgePointId: id,
      level: i < 8 ? ('emerging' as const) : ('learning' as const),
    }));
    const result = checkCheckpoint(states, KPS);
    expect(result.passed).toBe(true);
    expect(result.ratio).toBe(CHECKPOINT_PASS_RATIO);
    expect(result.weakIds).toHaveLength(2);
  });

  it('低于 80% 不通过，并给出薄弱知识点清单', () => {
    const states = KPS.map((id, i) => ({
      knowledgePointId: id,
      level: i < 5 ? ('emerging' as const) : ('untouched' as const),
    }));
    const result = checkCheckpoint(states, KPS);
    expect(result.passed).toBe(false);
    expect(result.weakIds).toHaveLength(5);
  });

  it('independent 视为达标', () => {
    const result = checkCheckpoint(
      [{ knowledgePointId: 'kp:x', level: 'independent' }],
      ['kp:x'],
    );
    expect(result.passed).toBe(true);
  });

  it('未出现在证据中的知识点按 untouched 计', () => {
    const result = checkCheckpoint([], ['kp:x', 'kp:y']);
    expect(result.passed).toBe(false);
    expect(result.weakIds).toEqual(['kp:x', 'kp:y']);
  });
});

describe('isCheckpointLevel', () => {
  it('仅 emerging 与 independent 达标', () => {
    expect(isCheckpointLevel('untouched')).toBe(false);
    expect(isCheckpointLevel('learning')).toBe(false);
    expect(isCheckpointLevel('emerging')).toBe(true);
    expect(isCheckpointLevel('independent')).toBe(true);
  });
});
