/**
 * 路由（HashRouter：GitHub Pages 无服务端重写，深链刷新不 404，PRD 10.12）
 * 主线：引导页 → 首页 → 课程地图 → 课程详情（播放器 Phase 2）
 * 家长线：长按 2 秒 → 家长验证门 → 家长中心 → 学习设置
 */
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '@/components/Toast';
import { AppProvider, useApp } from '@/services/storage/AppContext';
import { OnboardingPage } from '@/features/home/OnboardingPage';
import { HomePage } from '@/features/home/HomePage';
import { MapPage } from '@/features/curriculum/MapPage';
import { LessonDetailPage } from '@/features/curriculum/LessonDetailPage';
import { PlayerPage } from '@/features/lesson-player/PlayerPage';
import { CompletionPage } from '@/features/lesson-player/CompletionPage';
import { ParentGatePage } from '@/features/parent/ParentGatePage';
import { ParentCenterPage } from '@/features/parent/ParentCenterPage';
import { SettingsPage } from '@/features/parent/SettingsPage';
import { OfflinePage } from '@/features/parent/OfflinePage';
import { ReportPage } from '@/features/parent/ReportPage';
import { SpeakingPage } from '@/features/parent/SpeakingPage';
import { ProfilesPage } from '@/features/parent/ProfilesPage';
import { GuidePage } from '@/features/parent/GuidePage';
import { HelpPage } from '@/features/parent/HelpPage';
import { BackupPage } from '@/features/parent/BackupPage';
import { ReviewPage } from '@/features/review/ReviewPage';
import { WordBoxPage } from '@/features/box/WordBoxPage';
import { RewardsPage } from '@/features/rewards/RewardsPage';
import { ParentUnlockPage } from '@/features/parent/ParentUnlockPage';
import { ParentCustomWordsPage } from '@/features/parent/ParentCustomWordsPage';

function RootRedirect() {
  const { ready, settings } = useApp();
  if (!ready) return <div className="screen" aria-busy="true" />;
  return <Navigate to={settings?.onboardingDone ? '/home' : '/onboarding'} replace />;
}

export default function App() {
  return (
    <AppProvider>
      <ToastProvider>
        <HashRouter>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/home" element={<HomePage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/lesson/:lessonId" element={<LessonDetailPage />} />
            <Route path="/lesson/:lessonId/play" element={<PlayerPage />} />
            <Route path="/lesson/:lessonId/complete" element={<CompletionPage />} />
            <Route path="/review" element={<ReviewPage />} />
            <Route path="/box" element={<WordBoxPage />} />
            <Route path="/rewards" element={<RewardsPage />} />
            <Route path="/parent-gate" element={<ParentGatePage />} />
            <Route path="/parent" element={<ParentCenterPage />} />
            <Route path="/parent/settings" element={<SettingsPage />} />
            <Route path="/parent/offline" element={<OfflinePage />} />
            <Route path="/parent/report" element={<ReportPage />} />
            <Route path="/parent/speaking" element={<SpeakingPage />} />
            <Route path="/parent/profiles" element={<ProfilesPage />} />
            <Route path="/parent/guide" element={<GuidePage />} />
            <Route path="/parent/help" element={<HelpPage />} />
            <Route path="/parent/backup" element={<BackupPage />} />
            <Route path="/parent/unlock" element={<ParentUnlockPage />} />
            <Route path="/parent/custom-words" element={<ParentCustomWordsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
      </ToastProvider>
    </AppProvider>
  );
}
