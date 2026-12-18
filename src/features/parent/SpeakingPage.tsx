/**
 * S40 口语观察记录（PRD 8.6.1 家长标记闭环）
 * - 列出带口语环节的课程；播放示范音频；家长选择四级标记
 * - 每次标记 → speaking 证据 + 口语掌握重算 + +1⭐（每课程每天最多 1 次）
 * - 可修改（重新标记）/ 删除（二次确认；星星保留）；满 7 天轻提示
 * - 不录音、不上传（隐私，11.3）
 */
import { useEffect, useState } from 'react';
import { AppBar } from '@/components/AppBar';
import { Button, Chip, Modal } from '@/components/ui';
import { t } from '@/services/copy';
import { useApp } from '@/services/storage/AppContext';
import { useToast } from '@/components/Toast';
import { audioManager } from '@/services/audio/AudioManager';
import { getKnowledgePointTitle, getVocabularyById } from '@/services/courseData';
import {
  deleteSpeakingMark,
  speakingLessons,
  speakingKpOf,
  speakingMarksOf,
  speakingNudgeCount,
  writeSpeakingMark,
  SPEAKING_LEVEL_LABELS,
} from '@/services/speaking/speakingService';
import type { Lesson, SkillEvidence, SpeakingLevel } from '@/data/entities';

const LEVELS: SpeakingLevel[] = ['imitate', 'word', 'phrase', 'express'];

export function SpeakingPage() {
  const { profile, settings } = useApp();
  const { show } = useToast();
  const [marks, setMarks] = useState<Map<string, SkillEvidence[]>>(new Map());
  const [nudge, setNudge] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState<SkillEvidence | null>(null);
  const [loaded, setLoaded] = useState(false);
  const zh = settings?.zhAssist;
  const accent = settings?.accent ?? 'en-US';

  const lessons = speakingLessons();

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    void (async () => {
      const next = new Map<string, SkillEvidence[]>();
      for (const lesson of lessons) {
        next.set(lesson.lessonId, await speakingMarksOf(profile.id, lesson.lessonId));
      }
      const n = await speakingNudgeCount(profile.id);
      if (!cancelled) {
        setMarks(next);
        setNudge(n);
        setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profile]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (lesson: Lesson, level: SpeakingLevel) => {
    if (!profile) return;
    const kp = speakingKpOf(lesson);
    if (!kp) return;
    await writeSpeakingMark(profile.id, lesson.lessonId, kp, level);
    const rows = await speakingMarksOf(profile.id, lesson.lessonId);
    setMarks((prev) => new Map(prev).set(lesson.lessonId, rows));
    show(t('copy.speaking.saved', undefined, zh));
  };

  const doDelete = async () => {
    if (!profile || !confirmDelete) return;
    await deleteSpeakingMark(profile.id, confirmDelete.id);
    const rows = await speakingMarksOf(profile.id, confirmDelete.lessonId);
    setMarks((prev) => new Map(prev).set(confirmDelete.lessonId, rows));
    setConfirmDelete(null);
  };

  if (!profile || !loaded) return <div className="screen" aria-busy="true" />;

  return (
    <div className="screen">
      <AppBar title={t('copy.speaking.title', undefined, zh)} />
      <div className="content">
        <div className="scroll">
          <p style={{ fontSize: 18, color: 'var(--ink-500)', fontWeight: 700, margin: '0 0 16px' }}>
            {t('copy.speaking.sub', undefined, zh)}
          </p>
          {nudge > 0 && (
            <div className="card" style={{ marginBottom: 14, padding: '12px 16px', borderColor: 'var(--orange-100)', background: '#FFF7ED', boxShadow: 'none' }}>
              🌱 {t('copy.speaking.nudge', undefined, zh)}
            </div>
          )}
          {lessons.length === 0 ? (
            <div className="center-col" style={{ paddingTop: 50 }}>
              <div style={{ fontSize: 64 }}>🗣️</div>
              <p style={{ fontSize: 20, color: 'var(--ink-500)', marginTop: 10 }}>{t('copy.speaking.none', undefined, zh)}</p>
              <p style={{ fontSize: 17, color: 'var(--ink-400)' }}>{t('copy.speaking.noneSub', undefined, zh)}</p>
            </div>
          ) : (
            lessons.map((lesson) => {
              const lessonMarks = marks.get(lesson.lessonId) ?? [];
              const kp = speakingKpOf(lesson);
              const firstWord = getVocabularyById(lesson.vocabulary[0]);
              return (
                <div key={lesson.lessonId} className="card" style={{ marginBottom: 14, padding: '14px 16px', textAlign: 'left', boxShadow: 'none' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--ink-900)' }}>{lesson.title}</span>
                    {kp && <Chip color="blue">{getKnowledgePointTitle(kp)}</Chip>}
                    {firstWord && (
                      <Button variant="ghost" size="sm" style={{ minHeight: 44, padding: '0 14px' }} onClick={() => void audioManager.play(firstWord.audio, accent)}>
                        🔊 {t('copy.speaking.playSample', undefined, zh)}（{firstWord.word}）
                      </Button>
                    )}
                  </div>
                  <p style={{ fontSize: 17, fontWeight: 700, color: 'var(--ink-500)', margin: '10px 0 8px' }}>
                    {t('copy.speaking.levelTitle', undefined, zh)}
                  </p>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    {LEVELS.map((lv) => (
                      <button
                        key={lv}
                        className={`speak-lv ${lessonMarks[0]?.speakingLevel === lv ? 'sel' : ''}`}
                        onClick={() => void submit(lesson, lv)}
                        title={SPEAKING_LEVEL_LABELS[lv].zh}
                      >
                        {SPEAKING_LEVEL_LABELS[lv].zh}
                      </button>
                    ))}
                  </div>
                  {lessonMarks.length > 0 && (
                    <div style={{ marginTop: 10, fontSize: 16, color: 'var(--ink-400)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span>
                        {t('copy.speaking.latest', undefined, zh)}：{SPEAKING_LEVEL_LABELS[lessonMarks[0].speakingLevel as SpeakingLevel].zh} ·{' '}
                        {new Date(lessonMarks[0].timestamp).toLocaleDateString()}
                      </span>
                      <button
                        style={{ fontSize: 16, color: 'var(--danger)', fontWeight: 700, background: 'none', border: 'none' }}
                        onClick={() => setConfirmDelete(lessonMarks[0])}
                      >
                        {t('copy.speaking.delete', undefined, zh)}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {confirmDelete && (
        <Modal danger onClose={() => setConfirmDelete(null)} ariaLabel="删除口语标记确认">
          <div className="m-em" style={{ marginBottom: -4 }}>🗑️</div>
          <h3 style={{ fontSize: 28 }}>{t('copy.speaking.deleteTitle', undefined, zh)}</h3>
          <p style={{ margin: '12px 0 16px', fontSize: 18 }}>{t('copy.speaking.deleteBody', undefined, zh)}</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(null)}>
              {t('copy.modal.cancel', undefined, zh)}
            </Button>
            <Button variant="danger" size="sm" onClick={() => void doDelete()}>
              {t('copy.modal.confirm', undefined, zh)}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
