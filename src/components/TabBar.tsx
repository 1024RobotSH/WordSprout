/**
 * 底部标签栏（UI 稿 .tabbar：🏠首页 / 🗺️地图 / 🔁复习 / 🎁宝箱 / 👨‍👩‍👧家长）
 * 复习与宝箱在后续阶段上线：点击给出真实提示，不做假跳转（PRD 16.6）。
 */
import { useNavigate } from 'react-router-dom';
import { t } from '@/services/copy';
import { useApp } from '@/services/storage/AppContext';
import { useToast } from './Toast';

export type TabId = 'home' | 'map' | 'review' | 'box' | 'parent';

const TABS: { id: TabId; ic: string; zh: string }[] = [
  { id: 'home', ic: '🏠', zh: '首页' },
  { id: 'map', ic: '🗺️', zh: '地图' },
  { id: 'review', ic: '🔁', zh: '复习' },
  { id: 'box', ic: '🎁', zh: '宝箱' },
  { id: 'parent', ic: '👨‍👩‍👧', zh: '家长' },
];

export function TabBar({ active }: { active: TabId }) {
  const navigate = useNavigate();
  const { show } = useToast();
  const { settings } = useApp();
  const zh = (settings?.zhAssist ?? 'initial') !== 'off';

  const onTab = (id: TabId) => {
    switch (id) {
      case 'home':
        navigate('/home');
        break;
      case 'map':
        navigate('/map');
        break;
      case 'review':
        show(t('copy.common.reviewComingSoon', undefined, settings?.zhAssist));
        break;
      case 'box':
        show(t('copy.common.boxComingSoon', undefined, settings?.zhAssist));
        break;
      case 'parent':
        navigate('/parent-gate');
        break;
    }
  };

  return (
    <div className="tabbar">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          className={`tab ${active === tab.id ? 'on' : ''}`}
          onClick={() => onTab(tab.id)}
        >
          <span className="ic">{tab.ic}</span>
          {zh ? tab.zh : tab.id}
        </button>
      ))}
    </div>
  );
}
