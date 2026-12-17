/**
 * S17 家长验证门（UI 稿：两位数进位加法 / 退位减法，随机换题）
 * 超出 5–6 岁儿童口算范围、家长可轻松心算；答错只温和提示，不锁定、不惩罚。
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui';
import { t } from '@/services/copy';
import { generateGateQuestion } from '@/services/gate/gateQuestion';
import { useApp } from '@/services/storage/AppContext';

export function ParentGatePage() {
  const navigate = useNavigate();
  const { settings } = useApp();
  // 每次进入本页随机换题（PRD 9.2）；答错不换题、清空输入温和提示
  const [question] = useState(() => generateGateQuestion());
  const [input, setInput] = useState('');
  const [error, setError] = useState(false);

  const press = (key: string) => {
    if (key === 'del') {
      setInput((v) => v.slice(0, -1));
      setError(false);
      return;
    }
    if (key === 'ok') {
      if (input === String(question.answer)) {
        navigate('/parent');
        return;
      }
      setInput('');
      setError(true);
      return;
    }
    if (/^\d$/.test(key) && input.length < 2) {
      setInput((v) => v + key);
      setError(false);
    }
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];

  return (
    <div className="screen gate">
      <div className="gate-stage">
        <div className="gate-card">
          <div className="lock" aria-hidden="true">🔒</div>
          <div className="gate-title">{t('copy.gate.title', undefined, settings?.zhAssist)}</div>
          <div className="gate-sub">{t('copy.gate.sub', undefined, settings?.zhAssist)}</div>
          <div className="gate-display">
            <span>{question.text} =</span>
            <b id="gateInput">{input || '?'}</b>
          </div>
          <div className={`gate-msg ${error ? 'err' : ''}`} role="status">
            {error ? t('copy.gate.wrong', undefined, settings?.zhAssist) : t('copy.gate.inputHint', undefined, settings?.zhAssist)}
          </div>
          <div className="keypad">
            {keys.map((k) =>
              k === 'ok' ? (
                <button key={k} className="enter" onClick={() => press(k)} aria-label="确认">
                  ✓
                </button>
              ) : k === 'del' ? (
                <button key={k} onClick={() => press(k)} aria-label="退格">
                  ⌫
                </button>
              ) : (
                <button key={k} onClick={() => press(k)}>
                  {k}
                </button>
              ),
            )}
          </div>
          <Button variant="ghost" size="sm" onClick={() => navigate('/home')}>
            {t('copy.gate.back', undefined, settings?.zhAssist)}
          </Button>
        </div>
      </div>
    </div>
  );
}
