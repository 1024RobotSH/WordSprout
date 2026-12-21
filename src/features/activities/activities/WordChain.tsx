/**
 * G21 单词接龙 word_chain（PRD 5.2.1）
 * 配置：config.startWord 或 config.startWordId、config.validNext[]（可接的单词）、
 * config.options[]（选项，缺省取 validNext + config.distractors）。
 * 交互：看首词，选出能接上的下一词（首字母/尾音相接）；选对完成 / 选错记录明细并温和提示。
 */
import { Button } from '@/components/ui';
import { t } from '@/services/copy';
import { useToast } from '@/components/Toast';
import { getVocabularyById, getVocabularyByWord } from '@/services/courseData';
import type { ActivityComponentProps } from '../ActivityRenderer';

export function WordChain({ activity, api }: ActivityComponentProps) {
  const { show } = useToast();
  const zh = api.zhAssist;
  const startWord = (() => {
    const direct = String(activity.config.startWord ?? '');
    if (direct) return direct;
    const id = String(activity.config.startWordId ?? '');
    return id ? getVocabularyById(id)?.word ?? id : '';
  })();
  const validNext = (activity.config.validNext as string[] | undefined) ?? [];
  const distractors = (activity.config.distractors as string[] | undefined) ?? [];
  const options = (activity.config.options as string[] | undefined) ?? [...validNext, ...distractors];
  const startVocab = startWord ? getVocabularyByWord(startWord) : undefined;

  const tap = (word: string) => {
    if (validNext.includes(word)) {
      api.confirmCorrect();
    } else {
      api.recordMistake(`g21:${word}`);
      show(t('copy.activity.g21Wrong', undefined, zh));
    }
  };

  return (
    <>
      <div className="prompt">{t('copy.activity.g21Prompt', undefined, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g21Sub', undefined, zh)}</div>
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14, margin: '10px 0 18px' }}>
        <div className="card" style={{ padding: '12px 26px', textAlign: 'center', boxShadow: 'none' }}>
          <div style={{ fontSize: 40 }}>{startVocab?.emoji ?? '🔤'}</div>
          <div className="o-lbl letter" style={{ fontSize: 30 }}>{startWord || '—'}</div>
        </div>
        <span style={{ fontSize: 32, fontWeight: 800, color: 'var(--green-700)' }}>→</span>
        <div className="card" style={{ padding: '12px 26px', textAlign: 'center', boxShadow: 'none', border: '3px dashed var(--green-200)' }}>
          <div style={{ fontSize: 40 }}>❓</div>
          <div className="o-lbl letter" style={{ fontSize: 30 }}>?</div>
        </div>
      </div>
      <div className={`opt-grid ${options.length === 3 ? 'c3' : 'c2'}`}>
        {options.map((word) => {
          const vocab = getVocabularyByWord(word);
          return (
            <button key={word} className="opt" style={{ minHeight: 130 }} onClick={() => tap(word)}>
              {vocab?.emoji && <div style={{ fontSize: 40 }}>{vocab.emoji}</div>}
              <div className="o-lbl" style={{ fontSize: 26 }}>{word}</div>
            </button>
          );
        })}
      </div>
      <div style={{ textAlign: 'center', marginTop: 12 }}>
        <Button size="sm" variant="ghost" onClick={api.playPrompt}>
          🔊 {t('copy.activity.listenAgain', undefined, zh)}
        </Button>
      </div>
    </>
  );
}
