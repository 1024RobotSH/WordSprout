/**
 * S44 帮助与关于（PRD 8.6.2 / 9.2）
 * - 常见问题（音频无声 / 离线缓存 / 备份恢复 / 护眼时长）+ 重新查看陪学指南
 * - 关于：版本与隐私声明（数据仅本机）
 */
import { AppBar } from '@/components/AppBar';
import { Button } from '@/components/ui';
import { t } from '@/services/copy';
import { useApp } from '@/services/storage/AppContext';
import { useNavigate } from 'react-router-dom';
import { ASSET_CREDITS } from '@/data/credits';

const FAQS = [
  { q: 'copy.help.faq1Q', a: 'copy.help.faq1A' },
  { q: 'copy.help.faq2Q', a: 'copy.help.faq2A' },
  { q: 'copy.help.faq3Q', a: 'copy.help.faq3A' },
  { q: 'copy.help.faq4Q', a: 'copy.help.faq4A' },
];

export function HelpPage() {
  const { settings } = useApp();
  const navigate = useNavigate();
  const zh = settings?.zhAssist;

  return (
    <div className="screen">
      <AppBar title={t('copy.help.title', undefined, zh)} />
      <div className="content">
        <div className="scroll">
          <h3 style={{ fontSize: 22, margin: '0 0 12px' }}>{t('copy.help.faqTitle', undefined, zh)}</h3>
          {FAQS.map(({ q, a }) => (
            <div key={q} className="card" style={{ marginBottom: 10, padding: '14px 18px', textAlign: 'left', boxShadow: 'none' }}>
              <div style={{ fontSize: 19, fontWeight: 800, color: 'var(--ink-900)', marginBottom: 6 }}>
                ❓ {t(q as never, undefined, zh)}
              </div>
              <div style={{ fontSize: 17, fontWeight: 600, color: 'var(--ink-500)', lineHeight: 1.6 }}>{t(a as never, undefined, zh)}</div>
            </div>
          ))}

          <button
            className="card"
            style={{ width: '100%', marginTop: 6, padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 12, boxShadow: 'none', textAlign: 'left' }}
            onClick={() => navigate('/parent/guide')}
          >
            <div style={{ fontSize: 30 }}>💡</div>
            <div style={{ fontSize: 19, fontWeight: 800, color: 'var(--ink-900)' }}>{t('copy.help.guideReplay', undefined, zh)}</div>
          </button>

          <div className="card" style={{ marginTop: 14, padding: '14px 18px', textAlign: 'left', boxShadow: 'none' }}>
            <div style={{ fontSize: 19, fontWeight: 800, color: 'var(--ink-900)', marginBottom: 6 }}>
              📜 {t('copy.help.creditsTitle', undefined, zh)}
            </div>
            <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink-500)', lineHeight: 1.6, marginBottom: 8 }}>
              {t('copy.help.creditsIntro', undefined, zh)}
            </div>
            {ASSET_CREDITS.map((c) => (
              <div key={c.name} style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink-500)', lineHeight: 1.7 }}>
                <b style={{ color: 'var(--ink-900)' }}>{c.name}</b> · {c.license} · {c.usage}
              </div>
            ))}
          </div>

          <div className="card" style={{ marginTop: 14, padding: '14px 18px', textAlign: 'left', background: 'var(--green-050)', boxShadow: 'none' }}>
            <div style={{ fontSize: 19, fontWeight: 800, color: 'var(--green-700)', marginBottom: 6 }}>🌱 {t('copy.help.about', undefined, zh)}</div>
            <div style={{ fontSize: 17, fontWeight: 600, color: 'var(--ink-500)', lineHeight: 1.6 }}>{t('copy.help.aboutBody', undefined, zh)}</div>
            <div style={{ marginTop: 8, fontSize: 15, color: 'var(--ink-400)', fontWeight: 600 }}>
              <Button variant="ghost" size="sm" style={{ minHeight: 40, fontSize: 15 }} onClick={() => navigate('/parent/guide')}>
                {t('copy.guide.title', undefined, zh)} →
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
