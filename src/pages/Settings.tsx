import { useRef, useState, type ChangeEvent } from 'react';
import { useApp } from '../state';
import type { Page } from '../routes';
import type { Lang, MotionPref, NotificationPrefs, QualityPref, ThemeId } from '../types';
import { num } from '../lib/date';
import { catName } from '../lib/game';
import { exportBackup, parseBackup } from '../lib/storage';
import { useT } from '../lib/useT';
import type { TKey } from '../lib/i18n';
import {
  notificationSupport,
  requestNotificationPermission,
  showSystemNotification,
  statusKeyFrom,
  type PermissionState,
} from '../lib/reminders';
import { ConfirmModal, PageHeader, Toggle } from '../components/Common';
import CategoryIcon from '../components/CategoryIcon';
import Icon from '../components/Icon';

const APP_VERSION = '2.1.0';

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
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmSample, setConfirmSample] = useState(false);
  const [perm, setPerm] = useState<PermissionState>(() => notificationSupport());
  const fileRef = useRef<HTMLInputElement>(null);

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

  const downloadBackup = () => {
    try {
      const text = exportBackup(app.data);
      const blob = new Blob([text], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `oryth-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      app.notify(t('set.backupDone'));
    } catch {
      app.notify(t('set.backupFail'));
    }
  };

  const copyBackup = async () => {
    try {
      await navigator.clipboard.writeText(exportBackup(app.data));
      app.notify(t('set.copied'));
    } catch {
      app.notify(t('set.copyFail'));
    }
  };

  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = parseBackup(await file.text());
      if (!parsed) {
        app.notify(t('set.badBackup'));
        return;
      }
      app.replaceAll(parsed);
      app.notify(t('set.restoreDone'));
    } catch {
      app.notify(t('set.readFail'));
    }
  };

  const updateNotif = (patch: Partial<NotificationPrefs>) => {
    app.setPrefs({ notifications: { ...prefs.notifications, ...patch } });
  };

  const onToggleNotif = async (key: keyof NotificationPrefs, next: boolean) => {
    updateNotif({ [key]: next });
    if (next) {
      if (perm === 'default') {
        const result = await requestNotificationPermission();
        setPerm(result);
        if (result === 'denied') app.notify(t('set.notif.permDenied'));
        else if (result === 'unsupported') app.notify(t('set.notif.unsupportedMsg'));
      } else if (perm === 'denied') {
        app.notify(t('set.notif.permDenied'));
      } else if (perm === 'unsupported') {
        app.notify(t('set.notif.unsupportedMsg'));
      } else {
        app.notify(t('set.notif.enabledToast'));
      }
    } else {
      app.notify(t('set.notif.notNow'));
    }
  };

  const requestPerm = async () => {
    const result = await requestNotificationPermission();
    setPerm(result);
    if (result === 'denied') app.notify(t('set.notif.permDenied'));
    else if (result === 'unsupported') app.notify(t('set.notif.unsupportedMsg'));
    else if (result === 'granted') app.notify(t('set.notif.enabledToast'));
  };

  const testReminder = () => {
    const title = t('notify.testTitle');
    const body = t('notify.testBody');
    const shown = showSystemNotification(title, body);
    if (!shown) app.notify(`${title} — ${body}`);
    app.notify(t('set.notif.testSent'));
  };

  const dataSize = (() => {
    try {
      return Math.round(new Blob([JSON.stringify(app.data)]).size / 1024);
    } catch {
      return 0;
    }
  })();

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
      <PageHeader title={t('set.title')} sub={t('set.sub')} onBack={onBack} />

      {/* ظاهر و نمایش */}
      <section className="card settings-card">
        <div className="section-head">
          <h2 className="section-title row" style={{ gap: 7 }}>
            <Icon name="palette" size={16} color="var(--accent)" />
            {t('set.appearance')}
          </h2>
        </div>
        <div className="field">
          <span className="field-label">{t('set.theme')}</span>
          {seg<ThemeId>(
            [
              { id: 'cosmic', label: t('set.theme.cosmic') },
              { id: 'midnight', label: t('set.theme.midnight') },
            ],
            prefs.theme,
            (theme) => app.setPrefs({ theme }),
            t('set.theme'),
          )}
          <p className="tiny dim">{t('set.themeHint')}</p>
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
          <p className="tiny dim">{t('set.motionHint')}</p>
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
          <p className="tiny dim">{t('set.qualityHint')}</p>
        </div>
      </section>

      {/* زبان */}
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
        <p className="tiny dim">{t('set.languageHint')}</p>
      </section>

      {/* یادآوری‌ها */}
      <section className="card settings-card">
        <div className="section-head">
          <h2 className="section-title row" style={{ gap: 7 }}>
            <Icon name="bell" size={16} color="var(--accent)" />
            {t('set.notifications')}
          </h2>
        </div>
        <p className="tiny muted" style={{ lineHeight: 1.8 }}>{t('set.notifHint')}</p>
        <p className="tiny" style={{ color: perm === 'granted' ? 'var(--good)' : perm === 'denied' ? 'var(--warn)' : 'var(--muted)' }}>
          {t('set.notif.permission', { status: t(statusKeyFrom(perm)) })}
        </p>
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
        {perm !== 'granted' && perm !== 'unsupported' && (
          <button type="button" className="btn btn-sm" onClick={() => void requestPerm()}>
            {t('set.notif.enable')}
          </button>
        )}
        <button type="button" className="btn btn-sm btn-ghost" onClick={testReminder}>
          {t('set.notif.test')}
        </button>
      </section>

      {/* داده‌ها */}
      <section className="card settings-card">
        <div className="section-head">
          <h2 className="section-title row" style={{ gap: 7 }}>
            <Icon name="database" size={16} color="var(--accent)" />
            {t('set.data')}
          </h2>
        </div>
        <p className="tiny muted">
          {t('set.dataSize', {
            kb: num(dataSize, lang),
            acts: num(app.data.activities.length, lang),
            stories: num(app.data.stories.length, lang),
            notes: num(app.data.innerNotes.length, lang),
          })}
        </p>
        <div className="row wrap">
          <button type="button" className="btn btn-sm" onClick={downloadBackup}>
            <Icon name="download" size={15} />
            {t('set.backup')}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => void copyBackup()}>
            <Icon name="copy" size={15} />
            {t('set.copy')}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" size={15} />
            {t('set.restore')}
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImport} />
        </div>
        <div className="row wrap">
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirmSample(true)}>
            {t('set.sample')}
          </button>
          <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmReset(true)}>
            <Icon name="trash" size={15} />
            {t('set.reset')}
          </button>
        </div>
        <p className="tiny dim">{t('set.privacy')}</p>
      </section>

      {/* دسته‌ها */}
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
        <p className="tiny dim">{t('set.catHint')}</p>
      </section>

      {/* همراه هوشمند */}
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
      </section>

      {/* درباره */}
      <section className="card settings-card">
        <div className="section-head">
          <h2 className="section-title row" style={{ gap: 7 }}>
            <Icon name="info" size={16} color="var(--accent)" />
            {t('set.about')}
          </h2>
        </div>
        <p className="tiny muted" style={{ lineHeight: 1.85 }}>{t('set.about.text')}</p>
        <p className="tiny dim">{t('set.about.version', { v: APP_VERSION })}</p>
        <p className="tiny dim">{t('set.about.credits')}</p>
      </section>

      <ConfirmModal
        open={confirmReset}
        title={t('set.resetTitle')}
        text={t('set.resetText')}
        confirmLabel={t('set.resetBtn')}
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          app.resetAll();
          setConfirmReset(false);
          app.notify(t('set.resetDone'));
        }}
      />

      <ConfirmModal
        open={confirmSample}
        title={t('set.sampleTitle')}
        text={t('set.sampleText')}
        confirmLabel={t('set.sampleBtn')}
        onCancel={() => setConfirmSample(false)}
        onConfirm={() => {
          app.loadSample();
          setConfirmSample(false);
          app.notify(t('set.sampleDone'));
        }}
      />
    </div>
  );
}

export type { TKey };
