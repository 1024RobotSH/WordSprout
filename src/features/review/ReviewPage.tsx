/**
 * S14 复习中心（PRD 7.5.1 / 8.2.1 规则 5：复习始终可进入，不受锁定影响）
 * - 今日复习清单来自 buildReviewPlan（复习优先、每日上限 3–5、题型避开上次）
 * - 每项复习复用互动引擎（ActivityHost）播放该知识点匹配的课程活动
 * - 完成 → 推进调度（advanceSchedule）+ 掌握重算 + +1⭐（8.5.1 review_complete）
 * - 跳过不惩罚：次日重新进入清单
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui';
import { SproutBuddy } from '@/components/SproutBuddy';
import { t } from '@/services/copy';
import { useApp } from '@/services/storage/AppContext';
import { ActivityHost } from '@/features/activities/ActivityHost';
import { writeActivityEvidence } from '@/services/progress/evidenceService';
import { completeReview, getDueReviewItems, type DueReviewItem } from '@/services/review/reviewService';
import type { Accent } from '@/data/entities';

export function ReviewPage() {
  const navigate = useNavigate();
  const { profile, settings } = useApp();
  const [items, setItems] = useState<DueReviewItem[] | null>(null);
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const evaluationRef = useRef<{ correct: boolean; independent: boolean }>({ correct: false, independent: false });

  const accent: Accent = (settings?.accent as Accent) ?? 'en-US';

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    void (async () => {
      const due = await getDueReviewItems(profile.id);
      if (!cancelled) setItems(due);
    })();
    return () => {
      cancelled = true;
    };
  }, [profile]);

  /** 注入证据写入：捕获本次评价供调度推进使用（主链路仍走真实写入） */
  const captureEvidence = useCallback(
    (input: Parameters<typeof writeActivityEvidence>[0]) => {
      evaluationRef.current = {
        correct: input.evaluation.result === 'correct',
        independent: input.evaluation.independent,
      };
      return writeActivityEvidence(input);
    },
    [],
  );

  const onItemComplete = useCallback(async () => {
    if (!profile || !items) return;
    const item = items[index];
    await completeReview(profile.id, item.knowledgePointId, evaluationRef.current);
    if (index + 1 < items.length) {
      setIndex(index + 1);
    } else {
      setDone(true);
    }
  }, [profile, items, index]);

  if (!profile || items === null) return <div className="screen" aria-busy="true" />;

  if (items.length === 0) {
    return (
      <div className="screen">
        <div className="buddy tip" style={{ right: 22, bottom: 110 }}>
          <SproutBuddy size={76} />
        </div>
        <div className="content center-col">
          <div style={{ fontSize: 84 }}>🌤️</div>
          <h2 style={{ fontSize: 32, margin: '12px 0 8px' }}>{t('copy.review.none', undefined, settings?.zhAssist)}</h2>
          <p style={{ fontSize: 19, color: 'var(--ink-500)', marginBottom: 26 }}>{t('copy.review.noneSub', undefined, settings?.zhAssist)}</p>
          <Button size="sm" onClick={() => navigate('/home')}>{t('copy.review.backHome', undefined, settings?.zhAssist)}</Button>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="screen">
        <div className="buddy tip" style={{ right: 22, bottom: 110 }}>
          <SproutBuddy size={76} />
        </div>
        <div className="content center-col">
          <div style={{ fontSize: 84 }}>🎉</div>
          <h2 style={{ fontSize: 32, margin: '12px 0 8px' }}>{t('copy.review.allDone', undefined, settings?.zhAssist)}</h2>
          <p style={{ fontSize: 19, color: 'var(--ink-500)', marginBottom: 26 }}>{t('copy.review.allDoneSub', undefined, settings?.zhAssist)}</p>
          <Button size="sm" onClick={() => navigate('/home')}>{t('copy.review.backHome', undefined, settings?.zhAssist)}</Button>
        </div>
      </div>
    );
  }

  const item = items[index];
  if (!item.activity) {
    // 数据兜底：该知识点暂无可用活动配置（正常课程数据下不会发生）
    return (
      <div className="screen">
        <div className="content center-col">
          <p style={{ fontSize: 20, marginBottom: 20 }}>🔧 {t('copy.common.comingSoon', { name: item.knowledgePointId }, settings?.zhAssist)}</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button size="sm" onClick={() => void onItemComplete()}>{t('copy.review.nextItem', undefined, settings?.zhAssist)}</Button>
            <Button variant="ghost" size="sm" onClick={() => navigate('/home')}>
              {t('copy.review.backHome', undefined, settings?.zhAssist)}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <div className="home-head safe-top" style={{ padding: '0 22px', marginBottom: 0 }}>
        <button className="audio-mini" onClick={() => navigate('/home')} aria-label="返回">
          ‹
        </button>
        <div className="hi">
          🔁 {t('copy.review.title', undefined, settings?.zhAssist)}
          <span className="prof">{t('copy.review.item', { i: index + 1, n: items.length }, settings?.zhAssist)}</span>
        </div>
      </div>
      <ActivityHost
        key={`${index}-${item.knowledgePointId}`}
        activity={item.activity}
        profileId={profile.id}
        accent={accent}
        zhAssist={settings?.zhAssist}
        onComplete={() => void onItemComplete()}
        writeEvidence={captureEvidence}
      />
    </div>
  );
}
