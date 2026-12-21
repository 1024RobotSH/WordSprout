/**
 * G15 绘本互动阅读 story_explorer（PRD 5.2.1）
 * 配置：config.pages = [{ emoji, text, imageId? }]，可选 config.question = { prompt, options[], answer }。
 * 交互：逐页阅读 → 最后一页显示理解题（点对完成 / 点错记录明细并温和提示）；无题目则直接确认读完。
 * 故事页场景图（imageId，approved 后）优先于 Emoji 占位显示。
 */
import { useState } from 'react';
import { Button } from '@/components/ui';
import { t } from '@/services/copy';
import { useToast } from '@/components/Toast';
import { resolveImageSrc } from '@/services/imageAssets';
import type { ActivityComponentProps } from '../ActivityRenderer';

interface Page {
  emoji: string;
  text: string;
  imageId?: string;
}
interface StoryQuestion {
  prompt: string;
  options: string[];
  answer: string;
}

export function StoryExplorer({ activity, api }: ActivityComponentProps) {
  const { show } = useToast();
  const zh = api.zhAssist;
  const pages = (activity.config.pages as Page[] | undefined) ?? [];
  const question = activity.config.question as StoryQuestion | undefined;
  const [index, setIndex] = useState(0);
  const lastPage = index >= pages.length - 1;
  const page = pages[Math.min(index, Math.max(pages.length - 1, 0))];

  const tapOption = (option: string) => {
    if (!question) return;
    if (option === question.answer) {
      api.confirmCorrect();
    } else {
      api.recordMistake(`g15:${option}`);
      show(t('copy.activity.g15Wrong', undefined, zh));
    }
  };

  return (
    <>
      <div className="prompt">{t('copy.activity.g15Prompt', undefined, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g15Sub', undefined, zh)}</div>
      <div className="card" style={{ maxWidth: 640, margin: '8px auto 16px', padding: '20px 24px', textAlign: 'center', boxShadow: 'none' }}>
        {(() => {
          const src = resolveImageSrc(page?.imageId);
          return src ? (
            <img src={src} alt="" className="story-scene" />
          ) : (
            <div style={{ fontSize: 64 }} aria-hidden="true">{page?.emoji ?? '📖'}</div>
          );
        })()}
        <div style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.5, marginTop: 8 }}>{page?.text ?? ''}</div>
        <div className="evi" style={{ marginTop: 8 }}>
          {index + 1} / {Math.max(pages.length, 1)}
        </div>
      </div>
      {!lastPage && (
        <div style={{ textAlign: 'center' }}>
          <Button size="sm" onClick={() => setIndex((i) => i + 1)}>
            {t('copy.activity.g15Next', undefined, zh)}
          </Button>
        </div>
      )}
      {lastPage && question && (
        <>
          <div className="prompt" style={{ fontSize: 24, margin: '6px 0 10px' }}>{question.prompt}</div>
          <div className={`opt-grid ${question.options.length === 3 ? 'c3' : 'c2'}`}>
            {question.options.map((opt) => (
              <button key={opt} className="opt" style={{ minHeight: 110 }} onClick={() => tapOption(opt)}>
                <div className="o-lbl" style={{ fontSize: 24 }}>{opt}</div>
              </button>
            ))}
          </div>
        </>
      )}
      {lastPage && !question && (
        <div style={{ textAlign: 'center' }}>
          <Button size="sm" onClick={api.confirmCorrect}>
            {t('copy.activity.g15Done', undefined, zh)}
          </Button>
        </div>
      )}
    </>
  );
}
