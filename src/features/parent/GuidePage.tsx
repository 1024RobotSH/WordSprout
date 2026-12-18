/**
 * S42 新手家长引导（PRD 8.6.2）
 * - 4 步：如何陪学 / 如何理解报告 / 如何记录口语 / 复习与节奏；每步一屏、可跳过
 * - 首次进入家长中心自动弹出（onboardingDone=false）；本页可从家长中心/帮助随时重看
 * - 引导状态按档案保存（AppSettings.onboardingDone）
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppBar } from '@/components/AppBar';
import { Button } from '@/components/ui';
import { SproutBuddy } from '@/components/SproutBuddy';
import { t } from '@/services/copy';
import { useApp } from '@/services/storage/AppContext';

interface Step {
  ic: string;
  titleKey: string;
  bodyKey: string;
}

const STEPS: Step[] = [
  { ic: '🧸', titleKey: 'copy.guide.step1Title', bodyKey: 'copy.guide.step1Body' },
  { ic: '📊', titleKey: 'copy.guide.step2Title', bodyKey: 'copy.guide.step2Body' },
  { ic: '🗣️', titleKey: 'copy.guide.step3Title', bodyKey: 'copy.guide.step3Body' },
  { ic: '🔁', titleKey: 'copy.guide.step4Title', bodyKey: 'copy.guide.step4Body' },
];

export function GuidePage({ onDone }: { onDone?: () => void }) {
  const navigate = useNavigate();
  const { settings, markOnboardingDone } = useApp();
  const [step, setStep] = useState(0);
  const zh = settings?.zhAssist;

  const finish = async () => {
    await markOnboardingDone();
    if (onDone) onDone();
    else navigate('/parent');
  };

  const s = STEPS[step];

  return (
    <div className="screen">
      <AppBar title={t('copy.guide.title', undefined, zh)} />
      <div className="content">
        <div className="scroll">
          <div className="card" style={{ textAlign: 'center', padding: '26px 22px', boxShadow: 'none' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 6 }}>
              <SproutBuddy size={64} className="bob" />
            </div>
            <div style={{ fontSize: 54, margin: '4px 0 10px' }}>{s.ic}</div>
            <h3 style={{ fontSize: 26, margin: '0 0 12px', color: 'var(--ink-900)' }}>
              {t('copy.guide.title', undefined, zh)} · {step + 1}/4 {t(s.titleKey as never, undefined, zh)}
            </h3>
            <p style={{ fontSize: 19, lineHeight: 1.7, color: 'var(--ink-600)', fontWeight: 600, maxWidth: 560, margin: '0 auto 20px' }}>
              {t(s.bodyKey as never, undefined, zh)}
            </p>
            <div className="pill-progress" style={{ justifyContent: 'center', marginBottom: 18 }}>
              {STEPS.map((_, i) => (
                <i key={i} className={i < step ? 'on' : i === step ? 'cur' : ''} />
              ))}
            </div>
            <div className="row" style={{ justifyContent: 'center' }}>
              {step > 0 && (
                <Button variant="ghost" size="sm" onClick={() => setStep(step - 1)}>
                  {t('copy.player.prev', undefined, zh)}
                </Button>
              )}
              {step < STEPS.length - 1 ? (
                <>
                  <Button size="sm" onClick={() => setStep(step + 1)}>
                    {t('copy.guide.next', undefined, zh)}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => void finish()}>
                    {t('copy.guide.skip', undefined, zh)}
                  </Button>
                </>
              ) : (
                <Button size="sm" onClick={() => void finish()}>
                  {t('copy.guide.done', undefined, zh)}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
