/**
 * G22 情景角色扮演 role_play（PRD 5.2.1）
 * 配置：config.sceneEmoji、config.sceneText、options[]（表达选项）、answer（恰当表达）。
 * 交互：看情景 → 选出最合适的表达；选对进入正确反馈层，选错走宿主 S13/S47 流程。
 * 口语掌握仍由家长在口语观察（S40）标记，本活动只提供语言运用/口语练习证据。
 */
import { t } from '@/services/copy';
import type { ActivityComponentProps } from '../ActivityRenderer';

export function RolePlay({ activity, api }: ActivityComponentProps) {
  const zh = api.zhAssist;
  const sceneEmoji = String(activity.config.sceneEmoji ?? '🎭');
  const sceneText = String(activity.config.sceneText ?? activity.promptText ?? '');
  const options = activity.options ?? [];

  return (
    <>
      <div className="prompt">{t('copy.activity.g22Prompt', undefined, zh)}</div>
      <div className="prompt-sub">{t('copy.activity.g22Sub', undefined, zh)}</div>
      <div className="card" style={{ maxWidth: 620, margin: '8px auto 18px', padding: '18px 24px', textAlign: 'center', boxShadow: 'none' }}>
        <div style={{ fontSize: 60 }} aria-hidden="true">{sceneEmoji}</div>
        {sceneText && <div style={{ fontSize: 22, fontWeight: 700, marginTop: 6, lineHeight: 1.5 }}>{sceneText}</div>}
      </div>
      <div className={`opt-grid ${options.length === 3 ? 'c3' : 'c2'}`}>
        {options.map((option) => (
          <button
            key={option}
            className={`opt ${api.phase === 'hint2' && option === activity.answer ? 'hint-show' : ''}`}
            style={{ minHeight: 130 }}
            onClick={() => api.choose(option)}
            disabled={api.phase !== 'answering' && api.phase !== 'hint2'}
          >
            <div className="o-lbl" style={{ fontSize: 24 }}>{option}</div>
          </button>
        ))}
      </div>
    </>
  );
}
