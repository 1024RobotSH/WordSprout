/**
 * S01 引导启动页（UI 稿：小芽精灵从种子光环中登场，六段上浮动画约 1.2 秒）
 * 首次安装打开时出现一次；点击“开始探索”进入儿童首页；音频不自动播放。
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui';
import { SproutBuddy } from '@/components/SproutBuddy';
import { t } from '@/services/copy';
import { useApp } from '@/services/storage/AppContext';

const AVATARS = ['🐣', '🐰', '🦊', '🐻', '🐼', '🦁'];

export function OnboardingPage() {
  const navigate = useNavigate();
  const { markOnboardingDone, updateProfile, profile, settings } = useApp();
  const zh = (settings?.zhAssist ?? 'initial') !== 'off';
  const [nickname, setNickname] = useState('');
  const [avatar, setAvatar] = useState(() => (profile?.avatar && AVATARS.includes(profile.avatar) ? profile.avatar : AVATARS[0]));

  const start = async () => {
    if (profile) {
      await updateProfile(profile.id, { nickname: nickname.trim() || profile.nickname, avatar });
    }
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
        <div className="onboard-setup anim d5">
          <label className="onboard-label" htmlFor="onboard-nickname">
            {t('copy.onboard.nameLabel', undefined, settings?.zhAssist)}
          </label>
          <input
            id="onboard-nickname"
            className="input onboard-name"
            maxLength={12}
            placeholder={t('copy.onboard.namePh', undefined, settings?.zhAssist)}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
          />
          <div className="avatar-row onboard-avatars" role="group" aria-label={t('copy.profiles.avatar', undefined, settings?.zhAssist)}>
            {AVATARS.map((a) => (
              <button
                key={a}
                type="button"
                className={`avatar-pick ${avatar === a ? 'sel' : ''}`}
                onClick={() => setAvatar(a)}
                aria-pressed={avatar === a}
                aria-label={a}
              >
                {a}
              </button>
            ))}
          </div>
        </div>
        <Button className="anim d6" onClick={() => void start()} ariaLabel={t('copy.onboard.start', undefined, settings?.zhAssist)}>
          <span style={{ minWidth: 290, textAlign: 'center' }}>{t('copy.onboard.start', undefined, settings?.zhAssist)}</span>
        </Button>
      </div>
    </div>
  );
}
