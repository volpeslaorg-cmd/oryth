import { useState } from 'react';
import { useApp } from '../state';
import type { Page } from '../routes';
import type { Lang, MotionPref, NotificationPrefs, QualityPref, ThemeId } from '../types';
import { catName } from '../lib/game';
import { useT } from '../lib/useT';
import type { TKey } from '../lib/i18n';
import { PageHeader, Toggle } from '../components/Common';
import CategoryIcon from '../components/CategoryIcon';
import Icon from '../components/Icon';
import AccountSection from '../components/AccountSection';
import UpdatesSection from '../components/UpdatesSection';
import { APP_VERSION } from '../lib/app-version';

export default function Settings({ onBack, go }: { onBack: () => void; go: (page: Page) => void }) {
  const app = useApp();
  const { t, lang } = useT();
  const prefs = app.data.prefs;

  const [provider, setProvider] = useState(app.data.ai.provider);
  const [via, setVia] = useState(app.data.ai.via);
  const [endpoint, setEndpoint] = useState(app.data.ai.endpoint);
  const [model, setModel] = useState(app.data.ai.model);
  const [apiKey, setApiKey] = useState(app.data.ai.apiKey);
  const [newCat, setNewCat] = useState('');

  const saveAi = () => {
    if (provider === 'openai') {
      if (!endpoint.trim()) {
        app.notify(t('set.ai.missingEndpoint'));
        return;
      }
      if (via === 'direct' && !apiKey.trim()) {
        app.notify(t('set.ai.missingKey'));
        return;
      }
    }
    app.setAi({ provider, via, endpoint: endpoint.trim(), model: model.trim(), apiKey: via === 'proxy' ? '' : apiKey.trim() });
    app.notify(provider === 'openai' ? t('set.ai.savedCloud') : t('set.ai.savedLocal'));
  };

  const updateNotif = (patch: Partial<NotificationPrefs>) => {
    app.setPrefs({ notifications: { ...prefs.notifications, ...patch } });
  };

  const onToggleNotif = (key: keyof NotificationPrefs, next: boolean) => {
    updateNotif({ [key]: next });
    app.notify(next ? t('set.notif.enabledToast') : t('set.notif.notNow'));
  };

  const testReminder = () => {
    app.notify(`${t('notify.testTitle')} — ${t('notify.testBody')}`);
  };

  const seg = <T extends string>(options: { id: T; label: string }[], value: T, onChange: (next: T) => void, aria: string) => (
    <div className="segmented" role="tablist" aria-label={aria}>
      {options.map((o) => (
        <button key={o.id} type="button" role="tab" aria-selected={value === o.id} className={value === o.id ? 'seg active' : 'seg'} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="page">
      <PageHeader title={t('set.title')} onBack={onBack} />

      <details className="settings-accordion settings-account-accordion">
        <summary><span className="settings-accordion-icon"><Icon name="shield-check" size={17} /></span><strong>{lang === 'fa' ? 'حساب و امنیت' : 'Account & security'}</strong><Icon name="chevron-down" size={16} /></summary>
        <section className="settings-group">
          <AccountSection lang={lang} />
        </section>
      </details>

      <details className="settings-accordion" id="settings-updates">
        <summary><span className="settings-accordion-icon"><Icon name="refresh-cw" size={17} /></span><strong>{lang === 'fa' ? 'اپ و پشتیبانی' : 'App & support'}</strong><Icon name="chevron-down" size={16} /></summary>
        <section className="settings-group">
          <UpdatesSection lang={lang} />
          <button type="button" className="settings-entry" onClick={() => go('support')}>
            <span className="settings-entry-icon"><Icon name="life-buoy" size={19} /></span>
            <span className="grow settings-entry-copy"><strong>{lang === 'fa' ? 'پشتیبانی و گزارش مشکل' : 'Support & report'}</strong></span>
            <Icon name={lang === 'fa' ? 'back' : 'next'} size={17} />
          </button>
        </section>
      </details>


      
      <details className="settings-accordion">
      <summary><span className="settings-accordion-icon"><Icon name="palette" size={17} /></span><strong>{lang === 'fa' ? 'انتخاب تم' : 'Choose a theme'}</strong><Icon name="chevron-down" size={16} /></summary>
      <section className="card settings-card">
        <div className="section-head"><h2 className="section-title row" style={{ gap: 7 }}><Icon name="palette" size={16} color="var(--accent)" />{lang === 'fa' ? 'انتخاب تم' : 'Choose a theme'}</h2></div>
        <div className="field">
          <span className="field-label">{t('set.theme')}</span>
          <div className="theme-grid" role="group" aria-label={t('set.theme')}>
            {([
              ['cosmic', lang === 'fa' ? 'کیهانی' : 'Cosmic', '#8c78ff'],
              ['midnight', lang === 'fa' ? 'نیمه‌شب' : 'Midnight', '#52658d'],
              ['amber', lang === 'fa' ? 'کهربایی' : 'Amber', '#d99a45'],
              ['ocean', lang === 'fa' ? 'اقیانوسی' : 'Oceanic', '#2a9eb5'],
              ['forest', lang === 'fa' ? 'جنگلی' : 'Forest', '#3d9b70'],
              ['violet', lang === 'fa' ? 'بنفش' : 'Violet', '#9670d8'],
              ['crimson', lang === 'fa' ? 'زرشکی' : 'Crimson', '#c65b70'],
              ['arctic', lang === 'fa' ? 'قطبی' : 'Arctic', '#76b8d5'],
              ['emerald', lang === 'fa' ? 'زمردی' : 'Emerald', '#43ad91'],
              ['solar', lang === 'fa' ? 'خورشیدی' : 'Solar', '#d7b34f'],
            ] as [ThemeId, string, string][]).map(([id, label, color]) => (
              <button key={id} type="button" className={prefs.theme === id ? 'theme-choice active' : 'theme-choice'} aria-pressed={prefs.theme === id} onClick={() => app.setPrefs({ theme: id, themeChosen: true })}>
                <span className="theme-swatch" style={{ background: color }} />
                <span>{label}</span>
                {prefs.theme === id && <Icon name="check" size={15} />}
              </button>
            ))}
          </div>
          
        </div>
      </section></details>


      
      <details className="settings-accordion">
      <summary><span className="settings-accordion-icon"><Icon name="palette" size={17} /></span><strong>{lang === 'fa' ? 'ظاهر و کیفیت' : 'Appearance & quality'}</strong><Icon name="chevron-down" size={16} /></summary>
      <section className="card settings-card">
        <div className="section-head">
          <h2 className="section-title row" style={{ gap: 7 }}>
            <Icon name="palette" size={16} color="var(--accent)" />
            {t('set.appearance')}
          </h2>
        </div>
        <div className="field">
          <span className="field-label">{t('set.motion')}</span>
          {seg<MotionPref>(
            [
              { id: 'full', label: t('set.motion.full') },
              { id: 'reduced', label: t('set.motion.reduced') },
            ],
            prefs.motion,
            (motion) => app.setPrefs({ motion }),
            t('set.motion'),
          )}
          
        </div>
        <div className="field">
          <span className="field-label">{t('set.quality')}</span>
          {seg<QualityPref>(
            [
              { id: 'auto', label: t('set.quality.auto') },
              { id: 'high', label: t('set.quality.high') },
              { id: 'low', label: t('set.quality.low') },
            ],
            prefs.quality,
            (quality) => app.setPrefs({ quality }),
            t('set.quality'),
          )}
          
        </div>
      </section></details>


      
      <details className="settings-accordion">
      <summary><span className="settings-accordion-icon"><Icon name="globe" size={17} /></span><strong>{lang === 'fa' ? 'زبان' : 'Language'}</strong><Icon name="chevron-down" size={16} /></summary>
      <section className="card settings-card">
        <div className="section-head">
          <h2 className="section-title row" style={{ gap: 7 }}>
            <Icon name="globe" size={16} color="var(--accent)" />
            {t('set.language')}
          </h2>
        </div>
        {seg<Lang>(
          [
            { id: 'fa', label: t('set.language.fa') },
            { id: 'en', label: t('set.language.en') },
          ],
          prefs.language,
          (language) => app.setPrefs({ language }),
          t('set.language'),
        )}
        
      </section></details>


      
      <details className="settings-accordion">
      <summary><span className="settings-accordion-icon"><Icon name="bell" size={17} /></span><strong>{lang === 'fa' ? 'اعلان‌ها' : 'Notifications'}</strong><Icon name="chevron-down" size={16} /></summary>
      <section className="card settings-card">
        <div className="section-head">
          <h2 className="section-title row" style={{ gap: 7 }}>
            <Icon name="bell" size={16} color="var(--accent)" />
            {t('set.notifications')}
          </h2>
        </div>
        
        <div className="settings-list">
          <Toggle
            id="nf-missions"
            checked={prefs.notifications.missionReminders}
            onChange={(v) => void onToggleNotif('missionReminders', v)}
            label={t('set.notif.missions')}
          />
          <Toggle
            id="nf-summary"
            checked={prefs.notifications.dailySummary}
            onChange={(v) => void onToggleNotif('dailySummary', v)}
            label={t('set.notif.summary')}
          />
          <Toggle
            id="nf-activities"
            checked={prefs.notifications.activityReminders}
            onChange={(v) => void onToggleNotif('activityReminders', v)}
            label={t('set.notif.activities')}
          />
          <Toggle
            id="nf-events"
            checked={prefs.notifications.events}
            onChange={(v) => void onToggleNotif('events', v)}
            label={t('set.notif.events')}
          />
        </div>
        <button type="button" className="btn btn-sm btn-ghost" onClick={testReminder}>
          {t('set.notif.test')}
        </button>
      </section></details>


      
      <details className="settings-accordion">
      <summary><span className="settings-accordion-icon"><Icon name="tag" size={17} /></span><strong>{lang === 'fa' ? 'دسته‌بندی‌ها' : 'Categories'}</strong><Icon name="chevron-down" size={16} /></summary>
      <section className="card settings-card">
        <div className="section-head">
          <h2 className="section-title row" style={{ gap: 7 }}>
            <Icon name="tag" size={16} color="var(--accent)" />
            {t('set.categories')}
          </h2>
        </div>
        <div className="chip-row">
          {app.categories.map((c) => (
            <span key={c.id} className="chip">
              <CategoryIcon categoryId={c.id} color={c.color} size={15} />
              {catName(c, lang)}
              {c.custom && (
                <button
                  type="button"
                  className="link-btn"
                  style={{ padding: 0, fontSize: 11 }}
                  aria-label={t('set.catRemoveAria', { name: c.name })}
                  onClick={() => {
                    app.removeCustomCategory(c.id);
                    app.notify(t('set.catRemoved'));
                  }}
                >
                  <Icon name="close" size={12} />
                </button>
              )}
            </span>
          ))}
        </div>
        <div className="row">
          <input className="input grow" value={newCat} maxLength={30} placeholder={t('set.newCategory')} onChange={(e) => setNewCat(e.target.value)} />
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              if (!newCat.trim()) return;
              const id = app.addCustomCategory(newCat);
              setNewCat('');
              app.notify(id ? t('set.catCreated') : t('set.catExists'));
            }}
          >
            {t('set.create')}
          </button>
        </div>
        
      </section></details>


      
      <details className="settings-accordion">
      <summary><span className="settings-accordion-icon"><Icon name="sparkles" size={17} /></span><strong>{lang === 'fa' ? 'هوش مصنوعی' : 'AI assistant'}</strong><Icon name="chevron-down" size={16} /></summary>
      <section className="card settings-card">
        <div className="section-head">
          <h2 className="section-title row" style={{ gap: 7 }}>
            <Icon name="sparkles" size={16} color="var(--accent)" />
            {t('set.ai')}
          </h2>
        </div>
        <p className="tiny muted" style={{ lineHeight: 1.85 }}>{t('set.aiHint')}</p>
        {seg<'local' | 'openai'>(
          [
            { id: 'local', label: t('set.ai.local') },
            { id: 'openai', label: t('set.ai.openai') },
          ],
          provider,
          setProvider,
          t('set.ai'),
        )}
        {provider === 'openai' && (
          <>
            {seg<'direct' | 'proxy'>(
              [
                { id: 'direct', label: t('set.ai.via.direct') },
                { id: 'proxy', label: t('set.ai.via.proxy') },
              ],
              via,
              setVia,
              t('set.ai'),
            )}
            <p className="tiny dim" style={{ lineHeight: 1.8 }}>
              {via === 'proxy' ? t('set.ai.via.proxyHint') : t('set.ai.via.directHint')}
            </p>
            <div className="field">
              <label className="field-label" htmlFor="ai-end">{t('set.ai.endpoint')}</label>
              <input id="ai-end" className="input ltr" value={endpoint} placeholder="https://api.openai.com/v1/chat/completions" onChange={(e) => setEndpoint(e.target.value)} />
            </div>
            <div className="two-col">
              <div className="field">
                <label className="field-label" htmlFor="ai-model">{t('set.ai.model')}</label>
                <input id="ai-model" className="input ltr" value={model} placeholder="gpt-4o-mini" onChange={(e) => setModel(e.target.value)} />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="ai-key">{t('set.ai.key')}</label>
                <input
                  id="ai-key"
                  className="input ltr"
                  type="password"
                  value={via === 'proxy' ? '' : apiKey}
                  disabled={via === 'proxy'}
                  placeholder={via === 'proxy' ? '—' : 'sk-...'}
                  autoComplete="off"
                  onChange={(e) => setApiKey(e.target.value)}
                />
              </div>
            </div>
          </>
        )}
        <button type="button" className="btn btn-primary btn-sm" onClick={saveAi}>
          {t('set.ai.save')}
        </button>
        <p className="tiny dim">{t('set.ai.privacy')}</p>
        <button type="button" className="link-btn row" style={{ alignSelf: 'flex-start', gap: 6 }} onClick={() => go('memory')}>
          <Icon name="brain" size={15} />
          {t('set.ai.manageMemory')}
        </button>
      </section></details>


      
      <details className="settings-accordion">
      <summary><span className="settings-accordion-icon"><Icon name="info" size={17} /></span><strong>{lang === 'fa' ? 'دربارهٔ برنامه' : 'About ORYTH'}</strong><Icon name="chevron-down" size={16} /></summary>
      <section className="card settings-card">
        <div className="section-head">
          <h2 className="section-title row" style={{ gap: 7 }}>
            <Icon name="info" size={16} color="var(--accent)" />
            About ORYTH
          </h2>
        </div>
        <p className="tiny muted" style={{ lineHeight: 1.85 }}>{t('set.about.text')}</p>
        <p className="tiny dim">{t('set.about.version', { v: APP_VERSION })}</p>
        <p className="tiny dim">{t('set.about.credits')}</p>
        <div className="settings-list" style={{ marginTop: 16 }}>
          <button type="button" className="settings-entry" onClick={() => go('support')}>
            <span className="settings-entry-icon"><Icon name="life-buoy" size={19} /></span>
            <span className="grow settings-entry-copy"><strong>Report &amp; Support</strong><small>{lang === 'fa' ? 'گزارش مشکل یا دریافت پشتیبانی' : 'Report an issue or get help'}</small></span>
            <Icon name={lang === 'fa' ? 'back' : 'next'} size={17} />
          </button>
          <button type="button" className="settings-entry" onClick={() => document.getElementById('settings-updates')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
            <span className="settings-entry-icon"><Icon name="refresh-cw" size={19} /></span>
            <span className="grow settings-entry-copy"><strong>Updates</strong><small>{lang === 'fa' ? 'تغییرات و نسخه‌های جدید' : 'Release notes and new versions'}</small></span>
            <Icon name={lang === 'fa' ? 'back' : 'next'} size={17} />
          </button>
          <a className="settings-entry" href="https://t.me/VOLPESLADev" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
            <span className="settings-entry-icon"><Icon name="send" size={19} /></span>
            <span className="grow settings-entry-copy"><strong>Our Channel</strong><small>{lang === 'fa' ? 'کانال رسمی توسعه‌دهنده' : 'Follow the official developer channel'}</small></span>
            <Icon name="external-link" size={17} />
          </a>
        </div>
      </section></details>


      

    </div>
  );
}

export type { TKey };
