/**
 * S41 多档案管理（PRD 8.1.1）
 * - 最多 3 个档案，昵称+头像区分（不收集真实姓名/生日）
 * - 新建/切换/删除均已在路由层经过家长验证（本页仅入口于家长中心）
 * - 删除须二次确认并说明不可恢复；数据按 profileId 隔离
 */
import { Fragment, useState } from 'react';
import { AppBar } from '@/components/AppBar';
import { Button, Chip, Modal } from '@/components/ui';
import { t } from '@/services/copy';
import { useApp } from '@/services/storage/AppContext';
import { useToast } from '@/components/Toast';
import type { ChildProfile } from '@/data/entities';

const AVATARS = ['🐣', '🐰', '🦊', '🐻', '🐼', '🦁'];

export function ProfilesPage() {
  const { profile, settings, profiles, switchProfile, createProfile, updateProfile, deleteProfile } = useApp();
  const { show } = useToast();
  const [adding, setAdding] = useState(false);
  const [nickname, setNickname] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNickname, setEditNickname] = useState('');
  const [editAvatar, setEditAvatar] = useState(AVATARS[0]);
  const [confirmDelete, setConfirmDelete] = useState<ChildProfile | null>(null);
  const zh = settings?.zhAssist;

  const doCreate = async () => {
    const row = await createProfile(nickname, avatar);
    if (!row) {
      show(t('copy.profiles.maxReached', undefined, zh));
      return;
    }
    setAdding(false);
    setNickname('');
    setEditingId(null);
    show(t('copy.profiles.created', undefined, zh));
  };

  const startEdit = (p: ChildProfile) => {
    setEditingId(p.id);
    setEditNickname(p.nickname);
    setEditAvatar(AVATARS.includes(p.avatar) ? p.avatar : AVATARS[0]);
    setAdding(false);
  };

  const doEdit = async () => {
    if (!editingId) return;
    await updateProfile(editingId, { nickname: editNickname, avatar: editAvatar });
    setEditingId(null);
    show(t('copy.profiles.updated', undefined, zh));
  };

  const doSwitch = async (id: string) => {
    await switchProfile(id);
    show(t('copy.profiles.switched', undefined, zh));
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    if (editingId === confirmDelete.id) setEditingId(null);
    await deleteProfile(confirmDelete.id);
    setConfirmDelete(null);
  };

  if (!profile) return <div className="screen" aria-busy="true" />;

  return (
    <div className="screen">
      <AppBar title={t('copy.profiles.title', undefined, zh)} />
      <div className="content">
        <div className="scroll">
          <p style={{ fontSize: 18, color: 'var(--ink-500)', fontWeight: 700, margin: '0 0 16px' }}>
            {t('copy.profiles.sub', undefined, zh)}
          </p>
          {profiles.map((p) => (
            <Fragment key={p.id}>
              <div className="card" style={{ marginBottom: 12, padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 14, textAlign: 'left', boxShadow: 'none' }}>
                <div className="avatar" style={{ fontSize: 34 }}>{p.avatar}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 21, fontWeight: 800, color: 'var(--ink-900)' }}>{p.nickname}</div>
                </div>
                {p.id === profile.id ? (
                  <Chip color="green">{t('copy.profiles.current', undefined, zh)}</Chip>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => void doSwitch(p.id)}>
                    {t('copy.profiles.switchTo', undefined, zh)}
                  </Button>
                )}
                <button
                  style={{ fontSize: 16, color: 'var(--green-700)', fontWeight: 700, background: 'none', border: 'none' }}
                  onClick={() => startEdit(p)}
                >
                  {t('copy.profiles.edit', undefined, zh)}
                </button>
                {p.id !== profile.id && (
                  <button
                    style={{ fontSize: 16, color: 'var(--danger)', fontWeight: 700, background: 'none', border: 'none' }}
                    onClick={() => setConfirmDelete(p)}
                  >
                    {t('copy.profiles.delete', undefined, zh)}
                  </button>
                )}
              </div>
              {editingId === p.id && (
                <div className="card" style={{ marginBottom: 12, padding: '14px 18px', textAlign: 'left', boxShadow: 'none' }}>
                  <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 10 }}>{t('copy.profiles.editTitle', undefined, zh)}</div>
                  <input
                    className="input"
                    style={{ width: '100%', marginBottom: 10 }}
                    placeholder={t('copy.profiles.nicknamePh', undefined, zh)}
                    value={editNickname}
                    maxLength={12}
                    aria-label={t('copy.profiles.nickname', undefined, zh)}
                    onChange={(e) => setEditNickname(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
                    {AVATARS.map((a) => (
                      <button key={a} className={`speak-lv ${editAvatar === a ? 'sel' : ''}`} style={{ fontSize: 26, padding: '6px 12px' }} onClick={() => setEditAvatar(a)} aria-label={a}>
                        {a}
                      </button>
                    ))}
                  </div>
                  <div className="row" style={{ justifyContent: 'flex-end' }}>
                    <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>
                      {t('copy.modal.cancel', undefined, zh)}
                    </Button>
                    <Button size="sm" onClick={() => void doEdit()}>
                      {t('copy.profiles.save', undefined, zh)}
                    </Button>
                  </div>
                </div>
              )}
            </Fragment>
          ))}

          {adding ? (
            <div className="card" style={{ padding: '16px 18px', textAlign: 'left', boxShadow: 'none' }}>
              <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 10 }}>{t('copy.profiles.add', undefined, zh)}</div>
              <input
                className="input"
                style={{ width: '100%', marginBottom: 10 }}
                placeholder={t('copy.profiles.nicknamePh', undefined, zh)}
                value={nickname}
                aria-label={t('copy.profiles.nickname', undefined, zh)}
                onChange={(e) => setNickname(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
                {AVATARS.map((a) => (
                  <button key={a} className={`speak-lv ${avatar === a ? 'sel' : ''}`} style={{ fontSize: 26, padding: '6px 12px' }} onClick={() => setAvatar(a)} aria-label={a}>
                    {a}
                  </button>
                ))}
              </div>
              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <Button variant="ghost" size="sm" onClick={() => setAdding(false)}>
                  {t('copy.modal.cancel', undefined, zh)}
                </Button>
                <Button size="sm" onClick={() => void doCreate()}>
                  {t('copy.profiles.create', undefined, zh)}
                </Button>
              </div>
            </div>
          ) : (
            <button
              className="card"
              style={{ width: '100%', padding: '14px 18px', border: '2px dashed var(--green-100)', background: 'var(--green-050)', boxShadow: 'none', fontSize: 20, fontWeight: 800, color: 'var(--green-700)' }}
              onClick={() => setAdding(true)}
            >
              {t('copy.profiles.add', undefined, zh)}
            </button>
          )}
        </div>
      </div>

      {confirmDelete && (
        <Modal danger onClose={() => setConfirmDelete(null)} ariaLabel="删除档案确认">
          <div className="m-em" style={{ marginBottom: -4 }}>⚠️</div>
          <h3 style={{ fontSize: 28 }}>{t('copy.profiles.deleteTitle', undefined, zh)}</h3>
          <p style={{ margin: '12px 0 16px', fontSize: 18 }}>{t('copy.profiles.deleteBody', undefined, zh)}</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(null)}>
              {t('copy.modal.cancel', undefined, zh)}
            </Button>
            <Button variant="danger" size="sm" onClick={() => void doDelete()}>
              {t('copy.modal.confirm', undefined, zh)}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
