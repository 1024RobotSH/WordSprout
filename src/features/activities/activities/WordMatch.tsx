/**
 * G09 单词配对 word_match（PRD 5.2.1：图片、单词配对，词汇识别与阅读）
 * 配置：config.pairs = [{ image: 词图 ID, word: 单词 }]
 * 交互：点击左侧图片再点右侧单词（点击为主路径，拖动为 Phase 6 增强）；
 * 点错不结束题目、不弹反馈层：记录明细（判定不独立）并温和高亮回弹；
 * 全部配对完成后「完成配对」确认 → 正确反馈层。
 */
import { useState } from 'react';
import { Button, PicFrame } from '@/components/ui';
import { t } from '@/services/copy';
import { getVocabularyByImage } from '@/services/courseData';
import type { ActivityComponentProps } from '../ActivityRenderer';

interface Pair {
  image: string;
  word: string;
}

export function WordMatch({ activity, api }: ActivityComponentProps) {
  const zh = api.zhAssist;
  const pairs = (activity.config.pairs as Pair[] | undefined) ?? [];
  const [selected, setSelected] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [flashWrong, setFlashWrong] = useState<string | null>(null);

  const allDone = matched.size === pairs.length;

  const tapImage = (image: string) => {
    if (matched.has(image)) return;
    setSelected(image === selected ? null : image);
  };

  const tapWord = (word: string) => {
    if (!selected) return;
    const pair = pairs.find((p) => p.image === selected);
    if (pair && pair.word === word) {
      const next = new Set(matched);
      next.add(pair.image);
      setMatched(next);
      setSelected(null);
    } else {
      // 点错：记录明细（使判定不独立），温和回弹提示，不结束题目
      api.recordMistake(`${selected}→${word}`);
      setFlashWrong(word);
      setSelected(null);
      window.setTimeout(() => setFlashWrong(null), 500);
    }
  };

  return (
    <>
      <div className="prompt">{t('copy.activity.g09Prompt', undefined, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g09Sub', undefined, zh)}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto auto', justifyContent: 'center', columnGap: 120 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {pairs.map((p) => {
            const vocab = getVocabularyByImage(p.image);
            return (
              <button
                key={p.image}
                className={`opt ${matched.has(p.image) ? 'matched' : selected === p.image ? 'hint-show' : ''}`}
                style={{ padding: 10, borderWidth: 4 }}
                onClick={() => tapImage(p.image)}
              >
                <PicFrame emoji={vocab?.emoji ?? '🖼️'} imageId={vocab?.image} className="picker" />
              </button>
            );
          })}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {pairs.map((p) => (
            <button
              key={p.word}
              className={`opt ${matched.has(p.image) ? 'matched' : ''}`}
              style={{
                padding: 12,
                borderWidth: 4,
                ...(flashWrong === p.word ? { background: 'var(--gentle-error-bg)', borderColor: 'var(--gentle-error)' } : {}),
              }}
              onClick={() => tapWord(p.word)}
            >
              <div className="o-lbl letter" style={{ fontSize: 24 }}>{p.word}</div>
            </button>
          ))}
        </div>
      </div>
      <div style={{ textAlign: 'center', marginTop: 18 }}>
        <Button size="sm" onClick={api.confirmCorrect} disabled={!allDone}>
          {t('copy.activity.g09Done', undefined, zh)}
        </Button>
      </div>
    </>
  );
}
