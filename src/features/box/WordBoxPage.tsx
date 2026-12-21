/**
 * S15 单词宝箱 / S28–S29 词库浏览与检索
 * - 展示全部词汇（按主题分类）与家长自定义词
 * - 已收集：证据中出现过 kp:word.<wordId>；未解锁显示锁定态
 * - 支持关键词检索（英文词 / 中文释义）
 */
import { useEffect, useMemo, useState } from 'react';
import { AppBar } from '@/components/AppBar';
import { TabBar } from '@/components/TabBar';
import { PicFrame } from '@/components/ui';
import vocabJson from '@/data/curriculum/vocabulary.json';
import { useApp } from '@/services/storage/AppContext';
import { db } from '@/services/storage/db';
import { loadCustomWords, type CustomWord } from '@/services/customWords';

interface WordRow {
  id: string;
  word: string;
  meaningZh: string;
  category: string;
  emoji?: string;
  image?: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  C01: '问候', C02: '文具', C03: '颜色', C06: '数字', C08: '动物', C09: '小鸟',
  C10: '水果', C12: '食物', C13: '交通', C14: '家人', C15: '身体', C16: '服饰',
  C17: '玩具', C18: '厨房', C19: '自然', C20: '场所', C21: '动作',
};

const WORDS = (vocabJson as unknown as { words: WordRow[] }).words;

export function WordBoxPage() {
  const { profile, settings } = useApp();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [collected, setCollected] = useState<Set<string>>(new Set());
  const [custom, setCustom] = useState<CustomWord[]>([]);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    void (async () => {
      const evidence = await db.evidence.where('profileId').equals(profile.id).toArray();
      const words = await loadCustomWords(profile.id);
      if (!cancelled) {
        setCollected(new Set(evidence.map((e) => e.knowledgePointId)));
        setCustom(words);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profile]);

  const categories = useMemo(() => {
    const ids = [...new Set(WORDS.map((w) => w.category))];
    return ids.map((id) => ({ id, label: CATEGORY_LABELS[id] ?? id }));
  }, []);

  const zh = (settings?.zhAssist ?? 'initial') !== 'off';
  const q = query.trim().toLowerCase();
  const filtered = WORDS.filter((w) => {
    if (category === 'custom') return false;
    if (category !== 'all' && w.category !== category) return false;
    if (!q) return true;
    return w.word.toLowerCase().includes(q) || w.meaningZh.includes(q);
  });
  const filteredCustom = custom.filter((w) => {
    if (category !== 'all' && category !== 'custom') return false;
    if (!q) return true;
    return w.word.toLowerCase().includes(q) || w.meaningZh.includes(q);
  });
  const collectedCount = WORDS.filter((w) => collected.has(`kp:word.${w.id}`)).length + custom.length;

  return (
    <div className="screen">
      <AppBar title="单词宝箱" />
      <div className="content">
        <div className="scroll" style={{ paddingBottom: 24 }}>
          <div className="card" style={{ padding: 14, marginBottom: 12 }}>
            <div style={{ fontWeight: 800, fontSize: 20, color: 'var(--ink-700)' }}>
              🎁 已收集 {collectedCount} / {WORDS.length + custom.length} 个词
            </div>
            <input
              className="input"
              placeholder="搜索英文或中文，例如 cat / 猫"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ marginTop: 10, width: '100%' }}
              aria-label="搜索单词"
            />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              {[{ id: 'all', label: '全部' }, ...categories, { id: 'custom', label: '我的词' }].map((c) => (
                <button
                  key={c.id}
                  className={`chip ${category === c.id ? 'orange' : ''}`}
                  style={{ border: 'none', cursor: 'pointer' }}
                  onClick={() => setCategory(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {filteredCustom.length > 0 && (
            <>
              <div style={{ fontWeight: 800, fontSize: 20, margin: '10px 4px' }}>⭐ 我的词</div>
              <div className="opt-grid c3" style={{ gap: 10 }}>
                {filteredCustom.map((w) => (
                  <div key={w.id} className="card" style={{ padding: 12, textAlign: 'center', boxShadow: 'none' }}>
                    <div style={{ fontSize: 40 }}>{w.emoji ?? '⭐'}</div>
                    <div style={{ fontWeight: 800, fontSize: 20 }}>{w.word}</div>
                    {w.meaningZh && <div className="evi">{w.meaningZh}</div>}
                  </div>
                ))}
              </div>
            </>
          )}

          {filtered.length === 0 && filteredCustom.length === 0 ? (
            <div className="card empty-state" style={{ marginTop: 12 }}>
              <b>🔍</b>
              没有找到相关单词
            </div>
          ) : (
            [...new Set(filtered.map((w) => w.category))].map((cat) => (
              <div key={cat}>
                <div style={{ fontWeight: 800, fontSize: 18, margin: '14px 4px 6px', color: 'var(--ink-500)' }}>
                  {CATEGORY_LABELS[cat] ?? cat}
                </div>
                <div className="opt-grid c3" style={{ gap: 10 }}>
                  {filtered
                    .filter((w) => w.category === cat)
                    .map((w) => {
                      const isCollected = collected.has(`kp:word.${w.id}`);
                      return (
                        <div
                          key={w.id}
                          className="card"
                          style={{
                            padding: 12,
                            textAlign: 'center',
                            boxShadow: 'none',
                            opacity: isCollected ? 1 : 0.55,
                            borderStyle: isCollected ? 'solid' : 'dashed',
                          }}
                        >
                          {isCollected ? (
                            <PicFrame emoji={w.emoji ?? '🔤'} imageId={w.image} className="picker" />
                          ) : (
                            <div style={{ fontSize: 40 }}>🔒</div>
                          )}
                          <div style={{ fontWeight: 800, fontSize: 20, marginTop: 4 }}>{w.word}</div>
                          <div className="evi">{isCollected ? (zh ? w.meaningZh : '') : '待探索'}</div>
                        </div>
                      );
                    })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      <TabBar active="box" />
    </div>
  );
}
