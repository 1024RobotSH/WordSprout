/**
 * S30 星星与徽章奖励页（PRD 8.5.1）
 * 徽章只记录努力与坚持，不与正确率挂钩；获得后写入 rewards（reason=badge_award，objectId=badgeId）。
 */
import { useEffect, useMemo, useState } from 'react';
import { AppBar } from '@/components/AppBar';
import { useApp } from '@/services/storage/AppContext';
import { db } from '@/services/storage/db';
import { localDayKey, totalStars } from '@/services/progress/rewards';
import type { RewardRecord } from '@/data/entities';

interface Stats {
  rewards: RewardRecord[];
  completedLessons: number;
  masteredWords: number;
  streakDays: number;
  speakingLogs: number;
  reviewCount: number;
}

interface BadgeDef {
  id: string;
  emoji: string;
  title: string;
  desc: string;
  earned: (s: Stats) => boolean;
}

const BADGES: BadgeDef[] = [
  { id: 'badge_first_lesson', emoji: '🌱', title: '初芽破土', desc: '完成第一节课程', earned: (s) => s.completedLessons >= 1 },
  { id: 'badge_streak_3', emoji: '🔥', title: '坚持小芽', desc: '连续 3 天学习', earned: (s) => s.streakDays >= 3 },
  { id: 'badge_review_5', emoji: '🔁', title: '复习达人', desc: '完成 5 次复习', earned: (s) => s.reviewCount >= 5 },
  { id: 'badge_speaking_3', emoji: '🗣️', title: '口语小达人', desc: '记录 3 条口语观察', earned: (s) => s.speakingLogs >= 3 },
  { id: 'badge_words_10', emoji: '📚', title: '单词小收藏家', desc: '掌握 10 个单词', earned: (s) => s.masteredWords >= 10 },
  { id: 'badge_stars_50', emoji: '⭐', title: '星星收藏家', desc: '累计获得 50 颗星', earned: (s) => totalStars(s.rewards) >= 50 },
];

function maxStreak(days: string[]): number {
  if (days.length === 0) return 0;
  const sorted = [...new Set(days)].sort();
  let best = 1;
  let cur = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = Date.parse(`${sorted[i - 1]}T00:00:00`);
    const next = Date.parse(`${sorted[i]}T00:00:00`);
    if (Math.round((next - prev) / 86400_000) === 1) {
      cur += 1;
      best = Math.max(best, cur);
    } else {
      cur = 1;
    }
  }
  return best;
}

export function RewardsPage() {
  const { profile } = useApp();
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    void (async () => {
      const [sessions, rewards, evidence] = await Promise.all([
        db.sessions.where('profileId').equals(profile.id).toArray(),
        db.rewards.where('profileId').equals(profile.id).toArray(),
        db.evidence.where('profileId').equals(profile.id).toArray(),
      ]);
      const masteredWords = new Set(
        evidence.filter((e) => e.knowledgePointId.startsWith('kp:word.') && e.independent).map((e) => e.knowledgePointId),
      ).size;
      const next: Stats = {
        rewards,
        completedLessons: new Set(sessions.filter((s) => s.completed).map((s) => s.lessonId)).size,
        masteredWords,
        streakDays: maxStreak(sessions.map((s) => localDayKey(new Date(s.startedAt)))),
        speakingLogs: rewards.filter((r) => r.reason === 'speaking_log').length,
        reviewCount: rewards.filter((r) => r.reason === 'review_complete').length,
      };
      // 持久化新获得的徽章（去重）
      const existingBadges = new Set(rewards.filter((r) => r.reason === 'badge_award').map((r) => r.objectId));
      const today = localDayKey(new Date());
      for (const badge of BADGES) {
        if (badge.earned(next) && !existingBadges.has(badge.id)) {
          const row: RewardRecord = {
            id: `reward_badge_${badge.id}`,
            profileId: profile.id,
            type: 'badge',
            reason: 'badge_award',
            objectId: badge.id,
            dateKey: today,
            awardedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          await db.rewards.put(row);
          next.rewards = [...next.rewards, row];
        }
      }
      if (!cancelled) setStats(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [profile]);

  const stars = useMemo(() => (stats ? totalStars(stats.rewards) : 0), [stats]);

  return (
    <div className="screen">
      <AppBar title="星星与徽章" />
      <div className="content">
        <div className="scroll" style={{ paddingBottom: 24 }}>
          <div className="card" style={{ textAlign: 'center', padding: 18 }}>
            <div style={{ fontSize: 46 }}>⭐</div>
            <div style={{ fontSize: 32, fontWeight: 900, color: 'var(--orange-700, #C77A1A)' }}>{stars} 颗星</div>
            <div className="evi">
              已获得 {stats ? BADGES.filter((b) => b.earned(stats)).length : 0} / {BADGES.length} 枚徽章
            </div>
            {stats && (
              <div className="evi" style={{ marginTop: 6 }}>
                完成课程 {stats.completedLessons} · 连续学习 {stats.streakDays} 天 · 掌握单词 {stats.masteredWords}
              </div>
            )}
          </div>
          <div className="opt-grid c2" style={{ gap: 12, marginTop: 14 }}>
            {BADGES.map((b) => {
              const earned = stats ? b.earned(stats) : false;
              return (
                <div
                  key={b.id}
                  className="card"
                  style={{ padding: 14, textAlign: 'center', boxShadow: 'none', opacity: earned ? 1 : 0.45 }}
                >
                  <div style={{ fontSize: 44 }}>{earned ? b.emoji : '🔒'}</div>
                  <div style={{ fontWeight: 800, fontSize: 20, marginTop: 4 }}>{b.title}</div>
                  <div className="evi">{b.desc}</div>
                </div>
              );
            })}
          </div>
          <div className="evi" style={{ marginTop: 12, textAlign: 'center' }}>
            星星来自完成课程、复习、单元与口语记录；关闭奖励动画不影响奖励记录。
          </div>
        </div>
      </div>
    </div>
  );
}
