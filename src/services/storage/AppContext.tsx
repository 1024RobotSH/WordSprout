/**
 * 应用状态：档案 / 设置 / 轻提示
 * - 多档案（PRD 8.1.1）：同一设备最多 3 个档案，数据按 profileId 隔离；
 *   新建/切换/删除均须家长验证（入口在家长中心，路由层经家长验证门进入）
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

export const MAX_PROFILES = 3; // PRD 8.1.1

export interface AppState {
  ready: boolean;
  profile: ChildProfile | null;
  settings: AppSettings | null;
  profiles: ChildProfile[];
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  markOnboardingDone: () => Promise<void>;
  resetProfileData: () => Promise<void>;
  /** 新建档案（≤3 个；超出返回 null）并切换过去 */
  createProfile: (nickname: string, avatar: string) => Promise<ChildProfile | null>;
  /** 修改档案昵称 / 头像 */
  updateProfile: (profileId: string, patch: { nickname?: string; avatar?: string }) => Promise<ChildProfile | null>;
  switchProfile: (profileId: string) => Promise<void>;
  /** 删除档案（连带其全部数据；须调用方完成二次确认） */
  deleteProfile: (profileId: string) => Promise<void>;
  /** 备份恢复后重新加载当前档案（恢复可能替换了档案集合） */
  reloadProfiles: () => Promise<void>;
}

const AppContext = createContext<AppState | null>(null);

async function loadProfileState(currentId: string | undefined) {
  let current: ChildProfile | undefined = currentId ? await db.profiles.get(currentId) : undefined;
  if (!current) {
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
  return { profile: current, settings: settingsRow ?? null };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<ChildProfile | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [profiles, setProfiles] = useState<ChildProfile[]>([]);
  const profileRef = useRef<ChildProfile | null>(null);
  profileRef.current = profile;

  const refreshProfiles = useCallback(async () => {
    setProfiles(await db.profiles.toArray());
  }, []);

  const reloadProfiles = useCallback(async () => {
    const currentId = (await db.kv.get(KV_KEYS.currentProfileId))?.value as string | undefined;
    const loaded = await loadProfileState(currentId);
    setProfile(loaded.profile);
    setSettings(loaded.settings);
    await refreshProfiles();
  }, [refreshProfiles]);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      // 申请持久化存储（PRD 10.9；失败不阻断启动）
      try {
        if (navigator.storage?.persist) await navigator.storage.persist();
      } catch {
        /* 非安全上下文（开发环境 localhost 除外）等场景下忽略 */
      }

      const currentId = (await db.kv.get(KV_KEYS.currentProfileId))?.value as string | undefined;
      const loaded = await loadProfileState(currentId);
      if (!cancelled) {
        setProfile(loaded.profile);
        setSettings(loaded.settings);
        setProfiles(await db.profiles.toArray());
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

  const switchProfile = useCallback(
    async (profileId: string) => {
      const target = await db.profiles.get(profileId);
      if (!target) return;
      await db.kv.put({ key: KV_KEYS.currentProfileId, value: profileId });
      const settingsRow = await db.settings.get(`settings_${profileId}`);
      setProfile(target);
      setSettings(settingsRow ?? null);
    },
    [],
  );

  const createProfile = useCallback(
    async (nickname: string, avatar: string) => {
      const existing = await db.profiles.count();
      if (existing >= MAX_PROFILES) return null;
      const id = `profile_${Date.now()}`;
      const profileId = id;
      const row: ChildProfile = {
        id,
        nickname: nickname.trim() || '小芽',
        avatar: avatar.trim() || '🐣',
        createdAt: nowIso(),
        settingsRef: `settings_${profileId}`,
        updatedAt: nowIso(),
      };
      await db.transaction('rw', [db.profiles, db.settings], async () => {
        await db.profiles.add(row);
        await db.settings.add({
          id: row.settingsRef,
          profileId: id,
          ...structuredClone(DEFAULT_SETTINGS),
          updatedAt: nowIso(),
        });
      });
      await refreshProfiles();
      await switchProfile(id);
      return row;
    },
    [refreshProfiles, switchProfile],
  );

  const updateProfile = useCallback(
    async (profileId: string, patch: { nickname?: string; avatar?: string }) => {
      const target = await db.profiles.get(profileId);
      if (!target) return null;
      const updated: ChildProfile = {
        ...target,
        nickname: patch.nickname?.trim() || target.nickname,
        avatar: patch.avatar?.trim() || target.avatar,
        updatedAt: nowIso(),
      };
      await db.profiles.put(updated);
      await refreshProfiles();
      if (profileRef.current?.id === profileId) setProfile(updated);
      return updated;
    },
    [refreshProfiles],
  );

  const deleteProfile = useCallback(
    async (profileId: string) => {
      await db.transaction(
        'rw',
        [db.profiles, db.settings, db.sessions, db.attempts, db.evidence, db.mastery, db.reviewSchedule, db.rewards],
        async () => {
          await db.profiles.delete(profileId);
          await db.settings.delete(`settings_${profileId}`);
          await db.sessions.where('profileId').equals(profileId).delete();
          await db.attempts.where('profileId').equals(profileId).delete();
          await db.evidence.where('profileId').equals(profileId).delete();
          await db.mastery.where('profileId').equals(profileId).delete();
          await db.reviewSchedule.where('profileId').equals(profileId).delete();
          await db.rewards.where('profileId').equals(profileId).delete();
        },
      );
      await refreshProfiles();
      if (profileRef.current?.id === profileId) {
        const first = await db.profiles.orderBy('updatedAt').first();
        if (first) await switchProfile(first.id);
      }
    },
    [refreshProfiles, switchProfile],
  );

  // 高对比度 / 动画 / 字幕设置联动 body class（PRD 9.3.1）
  useEffect(() => {
    document.body.classList.toggle('hc', settings?.highContrast === true);
    document.body.classList.toggle('reduce-motion', settings?.animationsEnabled === false);
    document.body.classList.toggle('captions-off', settings?.captionsEnabled === false);
  }, [settings?.highContrast, settings?.animationsEnabled, settings?.captionsEnabled]);

  const value = useMemo<AppState>(
    () => ({
      ready,
      profile,
      settings,
      profiles,
      updateSettings,
      markOnboardingDone,
      resetProfileData,
      createProfile,
      updateProfile,
      switchProfile,
      deleteProfile,
      reloadProfiles,
    }),
    [ready, profile, settings, profiles, updateSettings, markOnboardingDone, resetProfileData, createProfile, updateProfile, switchProfile, deleteProfile, reloadProfiles],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
