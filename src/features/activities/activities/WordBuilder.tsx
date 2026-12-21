/**
 * G07 字母拼词 word_builder（PRD 5.2.1 / 5.5）
 * 配置：targetWord、graphemes[]、phonemes[]、distractors[]
 * 交互：点击字母依次填入空格（点击为主路径，拖动为 Phase 6 增强）；
 * 放错位置：字母弹回 + 温和提示（记录明细，判定不独立）；可清空重拼；
 * 全部填对后「拼好了」确认 → 正确反馈层。
 */
import { useMemo, useState } from 'react';
import { Button, PicFrame } from '@/components/ui';
import { t } from '@/services/copy';
import { getVocabularyByWord } from '@/services/courseData';
import { useToast } from '@/components/Toast';
import type { ActivityComponentProps } from '../ActivityRenderer';

export function WordBuilder({ activity, api, target }: ActivityComponentProps) {
  const { show } = useToast();
  const zh = api.zhAssist;
  const targetWord = String(activity.config.targetWord ?? '');
  const graphemes = (activity.config.graphemes as string[] | undefined) ?? targetWord.split('');
  const distractors = (activity.config.distractors as string[] | undefined) ?? [];
  const vocab = getVocabularyByWord(targetWord);

  const bank = useMemo(() => {
    const pool = [...graphemes, ...distractors];
    // 固定种子 Fisher-Yates：同配置下字母布局确定（可复现，避免随机布局闪烁）
    let seed = 42;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool;
  }, [graphemes.join('|'), distractors.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  const [filled, setFilled] = useState<string[]>([]);
  const [flashIndex, setFlashIndex] = useState<number | null>(null);

  const expectedAt = (index: number) => graphemes[index];

  const tapLetter = (letter: string) => {
    const index = filled.length;
    if (expectedAt(index) === letter) {
      setFilled([...filled, letter]);
    } else {
      // 放错：记录明细（判定不独立）+ 温和提示，字母不落格
      api.recordMistake(letter);
      setFlashIndex(index);
      show(t('copy.activity.g07WrongSpot', undefined, zh));
      window.setTimeout(() => setFlashIndex(null), 500);
    }
  };

  const clear = () => setFilled([]);
  const complete = filled.length === graphemes.length && filled.join('') === graphemes.join('');

  return (
    <>
      <div className="prompt">{t('copy.activity.g07Prompt', { word: targetWord }, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g07Sub', undefined, zh)}</div>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
        <PicFrame emoji={vocab?.emoji ?? target.emoji ?? '🔤'} imageId={vocab?.image ?? target.imageId} className="inline" />
      </div>
      <div className="word-slots">
        {graphemes.map((_, i) => (
          <div
            key={i}
            className={`letter-tile slot sm ${filled[i] ? '' : 'empty'} ${flashIndex === i ? 'wrong' : ''}`}
            style={flashIndex === i ? { borderColor: 'var(--gentle-error)' } : undefined}
          >
            {filled[i] ?? '?'}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 22, justifyContent: 'center', marginTop: 20, flexWrap: 'wrap' }}>
        {bank.map((letter, i) => (
          <button
            key={`${letter}-${i}`}
            className="letter-tile sm"
            onClick={() => tapLetter(letter)}
            disabled={complete}
          >
            {letter}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 14, justifyContent: 'center', marginTop: 18 }}>
        <Button variant="ghost" size="sm" onClick={clear} disabled={filled.length === 0}>
          {t('copy.activity.g07Clear', undefined, zh)}
        </Button>
        <Button size="sm" onClick={api.confirmCorrect} disabled={!complete}>
          {t('copy.activity.g07Done', undefined, zh)}
        </Button>
      </div>
    </>
  );
}
