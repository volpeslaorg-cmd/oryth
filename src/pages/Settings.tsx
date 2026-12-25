import { useRef, useState, type ChangeEvent } from 'react';
import { useApp } from '../state';
import type { Page } from '../routes';
import { faNum } from '../lib/date';
import { exportBackup, parseBackup } from '../lib/storage';
import { ConfirmModal, PageHeader } from '../components/Common';
import CategoryIcon from '../components/CategoryIcon';

export default function Settings({ onBack, go }: { onBack: () => void; go: (page: Page) => void }) {
  const app = useApp();
  const [provider, setProvider] = useState(app.data.ai.provider);
  const [endpoint, setEndpoint] = useState(app.data.ai.endpoint);
  const [model, setModel] = useState(app.data.ai.model);
  const [apiKey, setApiKey] = useState(app.data.ai.apiKey);
  const [newCat, setNewCat] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmSample, setConfirmSample] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const saveAi = () => {
    app.setAi({ provider, endpoint: endpoint.trim(), model: model.trim(), apiKey: apiKey.trim() });
    app.notify(provider === 'openai' && apiKey.trim() ? 'سرویس هوش ذخیره شد.' : 'حالت محلی فعال شد.');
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
      app.notify('فایل پشتیبان ساخته شد.');
    } catch {
      app.notify('ساخت فایل ممکن نشد.');
    }
  };

  const copyBackup = async () => {
    try {
      await navigator.clipboard.writeText(exportBackup(app.data));
      app.notify('پشتیبان در کلیپ‌بورد کپی شد.');
    } catch {
      app.notify('کپی ممکن نشد؛ از دکمهٔ دانلود استفاده کن.');
    }
  };

  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = parseBackup(await file.text());
      if (!parsed) {
        app.notify('این فایل پشتیبان درست به نظر نمی‌رسد.');
        return;
      }
      app.replaceAll(parsed);
      app.notify('داده‌ها بازیابی شد.');
    } catch {
      app.notify('خواندن فایل ممکن نشد.');
    }
  };

  const dataSize = (() => {
    try {
      return Math.round(new Blob([JSON.stringify(app.data)]).size / 1024);
    } catch {
      return 0;
    }
  })();

  return (
    <div className="page">
      <PageHeader title="تنظیمات" sub="داده‌ها، سرویس هوش و دسته‌ها" onBack={onBack} />

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <p className="strong small">سرویس همراه هوشمند</p>
        <p className="tiny muted" style={{ lineHeight: 1.85 }}>
          برنامه به‌طور پیش‌فرض کاملاً محلی و بدون اینترنت کار می‌کند. اگر بخواهی می‌توانی یک سرویس سازگار با OpenAI وصل کنی. کلید سرویس فقط روی همین دستگاه ذخیره می‌شود. نسخهٔ اندروید بدون دسترسی اینترنت است، پس آنجا حالت محلی فعال می‌ماند.
        </p>
        <div className="segmented" role="tablist" aria-label="نوع سرویس">
          <button type="button" role="tab" aria-selected={provider === 'local'} className={provider === 'local' ? 'seg active' : 'seg'} onClick={() => setProvider('local')}>
            حالت محلی
          </button>
          <button type="button" role="tab" aria-selected={provider === 'openai'} className={provider === 'openai' ? 'seg active' : 'seg'} onClick={() => setProvider('openai')}>
            سرویس OpenAI
          </button>
        </div>
        {provider === 'openai' && (
          <>
            <div className="field">
              <label className="field-label" htmlFor="ai-end">آدرس سرویس</label>
              <input id="ai-end" className="input ltr" value={endpoint} placeholder="https://api.openai.com/v1/chat/completions" onChange={(e) => setEndpoint(e.target.value)} />
            </div>
            <div className="two-col">
              <div className="field">
                <label className="field-label" htmlFor="ai-model">نام مدل</label>
                <input id="ai-model" className="input ltr" value={model} placeholder="gpt-4o-mini" onChange={(e) => setModel(e.target.value)} />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="ai-key">کلید سرویس</label>
                <input id="ai-key" className="input ltr" type="password" value={apiKey} placeholder="sk-..." autoComplete="off" onChange={(e) => setApiKey(e.target.value)} />
              </div>
            </div>
          </>
        )}
        <button type="button" className="btn btn-primary btn-sm" onClick={saveAi}>
          ذخیرهٔ تنظیمات هوش
        </button>
        <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => go('memory')}>
          مدیریت حافظهٔ همراه
        </button>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <p className="strong small">دسته‌های فعالیت</p>
        <div className="chip-row">
          {app.categories.map((c) => (
            <span key={c.id} className="chip">
              <span><CategoryIcon categoryId={c.id} color={c.color} /></span>
              {c.name}
              {c.custom && (
                <button type="button" className="link-btn" style={{ padding: 0, fontSize: 11 }} aria-label={`حذف ${c.name}`} onClick={() => app.removeCustomCategory(c.id)}>
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
        <div className="row">
          <input className="input grow" value={newCat} maxLength={30} placeholder="دستهٔ دلخواه تازه" onChange={(e) => setNewCat(e.target.value)} />
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              if (!newCat.trim()) return;
              const id = app.addCustomCategory(newCat);
              setNewCat('');
              app.notify(id ? 'دستهٔ تازه ساخته شد.' : 'این دسته از قبل وجود دارد.');
            }}
          >
            بساز
          </button>
        </div>
        <p className="tiny dim">با حذف یک دستهٔ دلخواه، فعالیت‌های آن به «دانش و یادگیری» منتقل می‌شوند.</p>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <p className="strong small">داده‌ها</p>
        <p className="tiny muted">
          حجم داده‌ها: {faNum(dataSize)} کیلوبایت · {faNum(app.data.activities.length)} فعالیت · {faNum(app.data.stories.length)} روایت · {faNum(app.data.innerNotes.length)} یادداشت
        </p>
        <div className="row wrap">
          <button type="button" className="btn btn-sm" onClick={downloadBackup}>
            دانلود پشتیبان
          </button>
          <button type="button" className="btn btn-sm" onClick={() => void copyBackup()}>
            کپی پشتیبان
          </button>
          <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()}>
            بازیابی از فایل
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImport} />
        </div>
        <div className="row wrap">
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setConfirmSample(true)}>
            بارگذاری داده نمونه
          </button>
          <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmReset(true)}>
            پاک کردن همهٔ داده‌ها
          </button>
        </div>
        <p className="tiny dim">داده‌ها فقط روی همین دستگاه (حافظهٔ مرورگر/برنامه) ذخیره می‌شوند. هیچ ارسال خودکاری به سرور وجود ندارد.</p>
      </section>

      <p className="tiny dim center">ORYTH · نسخهٔ ۲ · داده‌های نسخهٔ قبل به‌طور خودکار منتقل می‌شوند</p>

      <ConfirmModal
        open={confirmReset}
        title="پاک کردن همهٔ داده‌ها"
        text="همهٔ فعالیت‌ها، پیشرفت سیاره، روایت‌ها، یادداشت‌ها و حافظه پاک می‌شوند. اول پشتیبان بگیر."
        confirmLabel="همه را پاک کن"
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          app.resetAll();
          setConfirmReset(false);
          app.notify('همهٔ داده‌ها پاک شد.');
        }}
      />

      <ConfirmModal
        open={confirmSample}
        title="بارگذاری داده نمونه"
        text="داده‌های کنونی جای خود را به یک نمونهٔ دو هفته‌ای می‌دهند. اول پشتیبان بگیر."
        confirmLabel="نمونه را بارگذاری کن"
        onCancel={() => setConfirmSample(false)}
        onConfirm={() => {
          app.loadSample();
          setConfirmSample(false);
          app.notify('داده نمونه بارگذاری شد.');
        }}
      />
    </div>
  );
}
