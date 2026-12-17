/**
 * S01 引导启动页（UI 稿：小芽精灵从种子光环中登场，六段上浮动画约 1.2 秒）
 * 首次安装打开时出现一次；点击“开始探索”进入儿童首页；音频不自动播放。
 */
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui';
import { SproutBuddy } from '@/components/SproutBuddy';
import { t } from '@/services/copy';
import { useApp } from '@/services/storage/AppContext';

export function OnboardingPage() {
  const navigate = useNavigate();
  const { markOnboardingDone, settings } = useApp();
  const zh = (settings?.zhAssist ?? 'initial') !== 'off';

  const start = async () => {
    await markOnboardingDone();
    navigate('/home');
  };

  return (
    <div className="screen onboard">
      <div className="center">
        <div className="halo anim d1">
          <span className="deco" style={{ left: 10, top: 52 }}>
            ✨
          </span>
          <span className="deco" style={{ right: 16, top: 80, fontSize: 22 }}>
            🍃
          </span>
          <SproutBuddy size={168} className="bob" />
        </div>
        <div className="kicker anim d2">{t('copy.onboard.kicker', undefined, settings?.zhAssist)}</div>
        <div className="brand anim d3">
          {zh ? '芽语' : 'Sprout'} <em>WordSprout</em>
        </div>
        <div className="tagline anim d4">{t('copy.onboard.tagline', undefined, settings?.zhAssist)}</div>
        <div className="promise anim d4">{t('copy.onboard.promise', undefined, settings?.zhAssist)}</div>
        <div className="pill-row anim d5">
          <span>{t('copy.onboard.pillListen', undefined, settings?.zhAssist)}</span>
          <span>{t('copy.onboard.pillSpell', undefined, settings?.zhAssist)}</span>
          <span>{t('copy.onboard.pillSpeak', undefined, settings?.zhAssist)}</span>
        </div>
        <Button className="anim d6" onClick={() => void start()} ariaLabel={t('copy.onboard.start', undefined, settings?.zhAssist)}>
          <span style={{ minWidth: 290, textAlign: 'center' }}>{t('copy.onboard.start', undefined, settings?.zhAssist)}</span>
        </Button>
      </div>
    </div>
  );
}
