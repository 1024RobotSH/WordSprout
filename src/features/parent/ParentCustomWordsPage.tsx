/**
 * S50 家长自定义词：添加 / 删除本地自定义词，展示在单词宝箱「我的词」中。
 */
import { useEffect, useState } from 'react';
import { AppBar } from '@/components/AppBar';
import { Button } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { useApp } from '@/services/storage/AppContext';
import { addCustomWord, loadCustomWords, removeCustomWord, type CustomWord } from '@/services/customWords';

export function ParentCustomWordsPage() {
  const { profile } = useApp();
  const { show } = useToast();
  const [words, setWords] = useState<CustomWord[]>([]);
  const [word, setWord] = useState('');
  const [meaning, setMeaning] = useState('');
  const [emoji, setEmoji] = useState('');

  useEffect(() => {
    if (!profile) return;
    void loadCustomWords(profile.id).then(setWords);
  }, [profile]);

  const onAdd = async () => {
    if (!profile) return;
    if (!word.trim()) {
      show('请输入英文单词');
      return;
    }
    const next = await addCustomWord(profile.id, { word, meaningZh: meaning, emoji });
    if (next) setWords(next);
    setWord('');
    setMeaning('');
    setEmoji('');
    show('已添加到我的词');
  };

  const onDelete = async (id: string) => {
    if (!profile) return;
    setWords(await removeCustomWord(profile.id, id));
    show('已删除');
  };

  return (
    <div className="screen">
      <AppBar title="自定义词" />
      <div className="content">
        <div className="scroll" style={{ paddingBottom: 24 }}>
          <div className="card" style={{ padding: 14, marginBottom: 12 }}>
            <div style={{ fontWeight: 800, fontSize: 20 }}>➕ 添加自定义词</div>
            <div className="evi" style={{ marginTop: 4 }}>添加后可在首页「单词宝箱 → 我的词」中查看；仅保存在本设备。</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              <input className="input" placeholder="英文单词（必填）" value={word} onChange={(e) => setWord(e.target.value)} style={{ flex: 2, minWidth: 160 }} />
              <input className="input" placeholder="中文意思" value={meaning} onChange={(e) => setMeaning(e.target.value)} style={{ flex: 2, minWidth: 140 }} />
              <input className="input" placeholder="Emoji（可选）" value={emoji} onChange={(e) => setEmoji(e.target.value)} style={{ flex: 1, minWidth: 90 }} />
              <Button size="sm" onClick={() => void onAdd()}>添加</Button>
            </div>
          </div>

          <div style={{ fontWeight: 800, fontSize: 20, margin: '10px 4px' }}>我的词（{words.length}）</div>
          {words.length === 0 ? (
            <div className="card empty-state"><b>⭐</b>还没有自定义词</div>
          ) : (
            words.map((w) => (
              <div key={w.id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 12, marginBottom: 8, boxShadow: 'none' }}>
                <div style={{ fontSize: 30 }}>{w.emoji ?? '⭐'}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: 20 }}>{w.word}</div>
                  <div className="evi">{w.meaningZh || '—'}</div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => void onDelete(w.id)}>删除</Button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
