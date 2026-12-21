/**
 * S12 学习完成页
 * 确定性奖励展示：完成课程 +2 ⭐（8.5.1；重试同日不重复计分）；
 * 不显示评分；亲子陪学卡。
 */
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Button, Chip, ParentTip } from '@/components/ui';
import { SproutBuddy } from '@/components/SproutBuddy';
import { t } from '@/services/copy';
import { getLesson, getLessonWords } from '@/services/courseData';
import { playSfx } from '@/services/audio/Sfx';
import { totalStars } from '@/services/progress/rewards';
import { useApp } from '@/services/storage/AppContext';
import { db } from '@/services/storage/db';

/** 星星总数徽章（读取本地奖励记录） */
function StarsBadge({ profileId }: { profileId: string }) {
  const [stars, setStars] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const rewards = await db.rewards.where('profileId').equals(profileId).toArray();
      if (!cancelled) setStars(totalStars(rewards));
    })();
    return () => {
      cancelled = true;
    };
  }, [profileId]);
  return <div className="rs">⭐ {stars}</div>;
}

export function CompletionPage() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { profile, settings } = useApp();

  const lesson = lessonId ? getLesson(lessonId) : undefined;
  const words = lesson ? getLessonWords(lesson) : [];
  const awarded = (location.state as { awarded?: number } | null)?.awarded ?? 0;

  useEffect(() => {
    playSfx('complete');
  }, []);

  if (!lesson) {
    return (
      <div className="screen">
        <div className="content">
          <div className="card empty-state">
            <b>🔍</b>
            没有找到这节课
            <div style={{ marginTop: 16 }}>
              <Button size="sm" onClick={() => navigate('/home')}>
                返回首页
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const goAgain = () => navigate(`/lesson/${lesson.lessonId}/play`);
  const goLessons = () => navigate('/map', { state: { view: 'lessons', unitId: lesson.unitId } });

  return (
    <div className={`screen complete ${settings?.rewardAnimations === false ? 'reward-anim-off' : ''}`}>
      <div className="content">
        <div className="scroll result-scroll">
          <div className="result-wrap">
            <div className="result-card">
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <SproutBuddy size={92} className="bob" />
              </div>
              <div style={{ fontSize: 44, fontWeight: 900, color: 'var(--green-700)', marginTop: 4 }}>
                {t('copy.complete.wellDone', undefined, settings?.zhAssist)}
              </div>
              <div style={{ fontSize: 24, color: 'var(--ink-700)', fontWeight: 800, marginTop: 6 }}>
                {t(
                  'copy.complete.learned',
                  { words: words.map((w) => `${w.emoji ?? ''} ${w.word}`).join(' · ') },
                  settings?.zhAssist,
                )}
              </div>
              <div style={{ marginTop: 14, display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                <Chip color="orange">{t('copy.complete.starChip', undefined, settings?.zhAssist)}</Chip>
                <Chip>{t('copy.complete.minutesChip', { m: lesson.estimatedMinutes }, settings?.zhAssist)}</Chip>
              </div>
              <div className="result-grid">
                {words.map((w) => (
                  <div className="ri" key={w.id}>
                    <div style={{ fontSize: 44 }}>{w.emoji ?? '🔤'}</div>
                    <div className="rt">{w.word}</div>
                    <div className="rs">{w.meaningZh} · 能听辨</div>
                  </div>
                ))}
                <div className="ri">
                  <div style={{ fontSize: 44 }}>⭐</div>
                  <div className="rt">{t('copy.home.starsTitle', undefined, settings?.zhAssist)}</div>
                  {profile && <StarsBadge profileId={profile.id} />}
                </div>
              </div>
              {awarded === 0 && (
                <div className="evi" style={{ textAlign: 'center' }}>
                  {t('copy.complete.starDupNote', undefined, settings?.zhAssist)}
                </div>
              )}
              <ParentTip text={lesson.parentTip} mini />
              <div style={{ display: 'flex', gap: 14, marginTop: 22, justifyContent: 'center', flexWrap: 'wrap' }}>
                <Button onClick={goAgain}>{t('copy.complete.learnAgain', undefined, settings?.zhAssist)}</Button>
                <Button variant="ghost" onClick={goLessons}>
                  {t('copy.complete.lessons', undefined, settings?.zhAssist)}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
