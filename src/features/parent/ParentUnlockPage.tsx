/**
 * 家长手动开放单元 / Level（PRD 8.2.1 规则 4）
 * 写入 AppSettings.openedUnits / openedLevels，立即影响地图解锁判定。
 */
import { AppBar } from '@/components/AppBar';
import { Button } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { useApp } from '@/services/storage/AppContext';
import { course } from '@/services/courseData';

export function ParentUnlockPage() {
  const { settings, updateSettings } = useApp();
  const { show } = useToast();
  if (!settings) return <div className="screen" aria-busy="true" />;

  const openUnit = async (unitId: string, name: string) => {
    if (settings.openedUnits.includes(unitId)) return;
    await updateSettings({ openedUnits: [...settings.openedUnits, unitId] });
    show(`已开放单元：${name}`);
  };
  const openLevel = async (levelId: string, name: string) => {
    if (settings.openedLevels.includes(levelId)) return;
    await updateSettings({ openedLevels: [...settings.openedLevels, levelId] });
    show(`已开放：${name}`);
  };

  return (
    <div className="screen">
      <AppBar title="手动开放单元 / Level" />
      <div className="content">
        <div className="scroll" style={{ paddingBottom: 24 }}>
          <div className="card" style={{ padding: 14, marginBottom: 12 }}>
            <div style={{ fontWeight: 800, fontSize: 20 }}>🔓 家长手动开放</div>
            <div className="evi" style={{ marginTop: 6 }}>
              开放后孩子可直接从课程地图进入对应内容；不影响已有学习记录与掌握度判定。
            </div>
          </div>

          <div style={{ fontWeight: 800, fontSize: 20, margin: '10px 4px' }}>Level</div>
          {course.levels.map((l) => {
            const opened = settings.openedLevels.includes(l.id);
            const label = `Level ${l.level} · ${(l as { titleZh?: string }).titleZh ?? l.title ?? ''}`;
            return (
              <div key={l.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 12, marginBottom: 8, boxShadow: 'none' }}>
                <div style={{ flex: 1, fontWeight: 700 }}>{label}</div>
                <Button size="sm" variant={opened ? 'ghost' : 'primary'} disabled={opened} onClick={() => void openLevel(l.id, label)}>
                  {opened ? '已开放' : '开放'}
                </Button>
              </div>
            );
          })}

          <div style={{ fontWeight: 800, fontSize: 20, margin: '14px 4px 8px' }}>单元</div>
          {course.units.map((u) => {
            const opened = settings.openedUnits.includes(u.id);
            const label = `L${u.level} · ${(u as { titleZh?: string }).titleZh ?? u.id}`;
            return (
              <div key={u.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 12, marginBottom: 8, boxShadow: 'none' }}>
                <div style={{ flex: 1, fontWeight: 700 }}>{label}</div>
                <Button size="sm" variant={opened ? 'ghost' : 'primary'} disabled={opened} onClick={() => void openUnit(u.id, label)}>
                  {opened ? '已开放' : '开放'}
                </Button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
