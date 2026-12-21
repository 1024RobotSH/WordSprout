/**
 * G20 气球拼词 balloon_spell（PRD 5.2.1 / 9.5 游戏化扩展）
 * G07 拼词的气球皮肤：字母以漂浮气球呈现（CSS 浮动动画），点击依次填入空格；
 * 放错位置 → 温和提示 + 记录明细（判定不独立）+ 气球轻弹；可清空重拼；
 * 全部填对后「拼好了」确认 → 正确反馈层。
 * 配置（与 G07 相同）：targetWord、graphemes[]、phonemes[]、distractors[]。
 */
import { useMemo, useState } from 'react';
import { Button, PicFrame } from '@/components/ui';
import { t } from '@/services/copy';
import { getVocabularyByWord } from '@/services/courseData';
import { useToast } from '@/components/Toast';
import type { ActivityComponentProps } from '../ActivityRenderer';

export function BalloonSpell({ activity, api, target }: ActivityComponentProps) {
  const { show } = useToast();
  const zh = api.zhAssist;
  const targetWord = String(activity.config.targetWord ?? '');
  const graphemes = (activity.config.graphemes as string[] | undefined) ?? targetWord.split('');
  const distractors = (activity.config.distractors as string[] | undefined) ?? [];
  const vocab = getVocabularyByWord(targetWord);

  const bank = useMemo(() => {
    const pool = [...graphemes, ...distractors];
    let seed = 11;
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

  const tapBalloon = (letter: string) => {
    const index = filled.length;
    if (expectedAt(index) === letter) {
      setFilled([...filled, letter]);
    } else {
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
            className={`letter-tile slot sm ${filled[i] ? 'filled' : 'empty'} ${flashIndex === i ? 'wrong' : ''}`}
            style={flashIndex === i ? { borderColor: 'var(--gentle-error)' } : undefined}
          >
            {filled[i] ?? '?'}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 18, justifyContent: 'center', marginTop: 22, flexWrap: 'wrap' }}>
        {bank.map((letter, i) => (
          <button
            key={`${letter}-${i}`}
            className="balloon"
            style={{ animationDelay: `${(i % 4) * 0.45}s` }}
            onClick={() => tapBalloon(letter)}
            disabled={complete}
            aria-label={`气球 ${letter}`}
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
