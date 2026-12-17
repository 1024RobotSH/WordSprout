/**
 * 应用状态：档案 / 设置 / 轻提示
 * - 首次启动自动创建默认档案与设置（骨架；档案管理完整界面在后续阶段）
 * - 设置按档案保存；高对比度开关联动 body.hc
 * - 启动时申请 navigator.storage.persist()（PRD 10.9）
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AppSettings, ChildProfile } from '@/data/entities';
import { clampSettings, DEFAULT_SETTINGS } from '@/services/settings';
import { db, KV_KEYS } from './db';

const nowIso = () => new Date().toISOString();

export interface AppState {
  ready: boolean;
  profile: ChildProfile | null;
  settings: AppSettings | null;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  markOnboardingDone: () => Promise<void>;
  resetProfileData: () => Promise<void>;
}

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<ChildProfile | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const profileRef = useRef<ChildProfile | null>(null);
  profileRef.current = profile;

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      // 申请持久化存储（PRD 10.9；失败不阻断启动）
      try {
        if (navigator.storage?.persist) await navigator.storage.persist();
      } catch {
        /* 非安全上下文（开发环境 localhost 除外）等场景下忽略 */
      }

      let currentId = (await db.kv.get(KV_KEYS.currentProfileId))?.value as string | undefined;
      let current: ChildProfile | undefined = currentId ? await db.profiles.get(currentId) : undefined;

      if (!current) {
        // 首次启动：创建默认档案（档案管理界面在后续阶段，此处保证流程可走通）
        const first = await db.profiles.orderBy('updatedAt').first();
        if (first) {
          current = first;
        } else {
          const id = `profile_${Date.now()}`;
          const profileId = id;
          current = {
            id,
            nickname: '小芽',
            avatar: '🐣',
            createdAt: nowIso(),
            settingsRef: `settings_${profileId}`,
            updatedAt: nowIso(),
          };
          await db.profiles.add(current);
          await db.settings.add({
            id: current.settingsRef,
            profileId: id,
            ...structuredClone(DEFAULT_SETTINGS),
            updatedAt: nowIso(),
          });
        }
        await db.kv.put({ key: KV_KEYS.currentProfileId, value: current.id });
        currentId = current.id;
      }

      const settingsRow = await db.settings.get(`settings_${current.id}`);
      if (!cancelled) {
        setProfile(current);
        setSettings(settingsRow ?? null);
        setReady(true);
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    const p = profileRef.current;
    if (!p) return;
    const id = `settings_${p.id}`;
    const existing = (await db.settings.get(id)) ?? null;
    const merged = clampSettings({ ...existing, ...patch } as Partial<AppSettings>);
    const row: AppSettings = { id, profileId: p.id, ...merged, updatedAt: nowIso() };
    await db.settings.put(row);
    setSettings(row);
  }, []);

  const markOnboardingDone = useCallback(async () => {
    await updateSettings({ onboardingDone: true });
  }, [updateSettings]);

  const resetProfileData = useCallback(async () => {
    const p = profileRef.current;
    if (!p) return;
    await db.transaction(
      'rw',
      [db.sessions, db.attempts, db.evidence, db.mastery, db.reviewSchedule, db.rewards],
      async () => {
        await db.sessions.where('profileId').equals(p.id).delete();
        await db.attempts.where('profileId').equals(p.id).delete();
        await db.evidence.where('profileId').equals(p.id).delete();
        await db.mastery.where('profileId').equals(p.id).delete();
        await db.reviewSchedule.where('profileId').equals(p.id).delete();
        await db.rewards.where('profileId').equals(p.id).delete();
      },
    );
  }, []);

  // 高对比度开关联动 body.hc（PRD 9.3.1）
  useEffect(() => {
    document.body.classList.toggle('hc', settings?.highContrast === true);
  }, [settings?.highContrast]);

  const value = useMemo<AppState>(
    () => ({ ready, profile, settings, updateSettings, markOnboardingDone, resetProfileData }),
    [ready, profile, settings, updateSettings, markOnboardingDone, resetProfileData],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
