/**
 * S15 单词宝箱 / S28–S29 词库浏览与检索
 * - 展示全部词汇（按主题分类）与家长自定义词
 * - 已收集：证据中出现过 kp:word.<wordId>；未解锁显示锁定态
 * - 支持关键词检索（英文词 / 中文释义）
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppBar } from '@/components/AppBar';
import { TabBar } from '@/components/TabBar';
import { Button, PicFrame } from '@/components/ui';
import vocabJson from '@/data/curriculum/vocabulary.json';
import { course } from '@/services/courseData';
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
  C01: '问候', C02: '文具', C03: '颜色', C04: '形状', C05: '天气', C06: '数字', C07: '时间',
  C08: '动物', C09: '鸟与昆虫', C10: '水果', C11: '蔬菜', C12: '食物', C13: '交通', C14: '家人',
  C15: '身体', C16: '服饰', C17: '玩具', C18: '家居', C19: '自然', C20: '场所', C21: '动作',
  C22: '家具', C23: '情绪', C24: '描述词', C25: '方位与常用词', C26: '校园与常用词',
  C27: '运动', C28: '节日',
};

const WORDS = (vocabJson as unknown as { words: WordRow[] }).words;

/** 每次渲染的单词数量：分批加载，避免 500+ 卡片一次性进入 DOM */
const PAGE_SIZE = 60;

export function WordBoxPage() {
  const { profile, settings } = useApp();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [collected, setCollected] = useState<Set<string>>(new Set());
  const [custom, setCustom] = useState<CustomWord[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, category]);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    void (async () => {
      const [evidence, sessions, words] = await Promise.all([
        db.evidence.where('profileId').equals(profile.id).toArray(),
        db.sessions
          .where('profileId')
          .equals(profile.id)
          .and((s) => s.completed === true)
          .toArray(),
        loadCustomWords(profile.id),
      ]);
      if (!cancelled) {
        const collectedIds = new Set(evidence.map((e) => e.knowledgePointId));
        // 完成课程即视为接触并收集了该课全部词汇（含未单独做活动的拓展词）
        const completedLessons = new Set(sessions.map((s) => s.lessonId));
        for (const lesson of course.lessons) {
          if (!completedLessons.has(lesson.lessonId)) continue;
          for (const wordId of lesson.vocabulary) collectedIds.add(`kp:word.${wordId}`);
        }
        setCollected(collectedIds);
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
  const visible = filtered.slice(0, visibleCount);
  const remaining = filtered.length - visible.length;
  const collectedCount = WORDS.filter((w) => collected.has(`kp:word.${w.id}`)).length + custom.length;

  return (
    <div className="screen">
      <AppBar title="单词宝箱" />
      <div className="content">
        <div className="scroll" style={{ paddingBottom: 24 }} ref={scrollRef}>
          <div className="card word-box-tools" style={{ padding: 12, marginBottom: 8 }}>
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
                  onClick={() => {
                    setCategory(c.id);
                    scrollRef.current?.scrollTo({ top: 0 });
                  }}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {filteredCustom.length > 0 && (
            <>
              <div className="word-box-head">⭐ 我的词</div>
              <div className="word-box-grid">
                {filteredCustom.map((w) => (
                  <div key={w.id} className="card word-box-card">
                    <div className="word-box-emoji">{w.emoji ?? '⭐'}</div>
                    <div className="word-box-word">{w.word}</div>
                    {w.meaningZh && <div className="word-box-meaning">{w.meaningZh}</div>}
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
            <>
              {[...new Set(visible.map((w) => w.category))].map((cat) => (
                <div key={cat}>
                  <div className="word-box-head">
                    {CATEGORY_LABELS[cat] ?? cat}
                    <span className="word-box-head-count">{filtered.filter((w) => w.category === cat).length} 词</span>
                  </div>
                  <div className="word-box-grid">
                    {visible
                      .filter((w) => w.category === cat)
                      .map((w) => {
                        const isCollected = collected.has(`kp:word.${w.id}`);
                        return (
                          <div key={w.id} className={`card word-box-card ${isCollected ? '' : 'locked'}`}>
                            {isCollected ? (
                              <PicFrame emoji={w.emoji ?? '🔤'} imageId={w.image} />
                            ) : (
                              <div className="word-box-lock" aria-hidden="true">🔒</div>
                            )}
                            <div className="word-box-word">{w.word}</div>
                            <div className="word-box-meaning">{isCollected ? (zh ? w.meaningZh : '') : '🔒 待探索'}</div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              ))}
              {remaining > 0 && (
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}>
                  <Button variant="ghost" size="sm" onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}>
                    加载更多（还有 {remaining} 个）
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      <TabBar active="box" />
    </div>
  );
}
