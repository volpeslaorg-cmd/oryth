import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../state';
import { activeProvider, buildInsights, isCloudConfigured, localReply } from '../lib/ai';
import { num } from '../lib/date';
import { useT } from '../lib/useT';
import { PageHeader } from '../components/Common';
import Icon from '../components/Icon';
import type { Page } from '../routes';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  local?: boolean;
}

const CHAT_KEY = 'oryth:chat:v1';
const QUICK_KEYS = ['ai.quick.summary', 'ai.quick.mission', 'ai.quick.planet', 'ai.quick.motivation'] as const;

function loadChat(): Message[] {
  try {
    const raw = localStorage.getItem(CHAT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Message[];
    return Array.isArray(parsed) ? parsed.slice(-30) : [];
  } catch {
    return [];
  }
}

export default function AI({ onBack, go }: { onBack: () => void; go: (page: Page) => void }) {
  const app = useApp();
  const { t, lang } = useT();
  const cloud = isCloudConfigured(app.data);
  const [messages, setMessages] = useState<Message[]>(() => loadChat());
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const insights = useMemo(() => buildInsights(app.data), [app.data]);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_KEY, JSON.stringify(messages.slice(-30)));
    } catch {
      // ignore
    }
  }, [messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages]);

  const send = async (text: string) => {
    const clean = text.trim();
    if (!clean || busy) return;
    const userMsg: Message = { id: `u-${Date.now()}`, role: 'user', content: clean };
    setMessages((m) => [...m, userMsg]);
    setInput('');
    setBusy(true);
    let reply: Message;
    try {
      const provider = activeProvider(app.data.ai);
      if (provider.id !== 'local') {
        const history = messages.slice(-8).map((m) => ({ role: m.role, content: m.content }));
        const content = await provider.chat({ message: clean, data: app.data, history });
        reply = { id: `a-${Date.now()}`, role: 'assistant', content };
      } else {
        const content = await provider.chat({ message: clean, data: app.data, history: [] });
        reply = { id: `a-${Date.now()}`, role: 'assistant', content, local: true };
      }
    } catch {
      reply = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: `${t('ai.errorFallback')}\n${localReply(clean, app.data)}`,
        local: true,
      };
    }
    setMessages((m) => [...m, reply]);
    setBusy(false);
  };

  return (
    <div className="page">
      <PageHeader
        title={t('ai.title')}
        sub={cloud ? t('ai.sub.cloud') : t('ai.sub.local')}
        onBack={onBack}
        action={
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => go('memory')}>
            <Icon name="brain" size={15} />
            {t('ai.memoryBtn')}
          </button>
        }
      />

      {!cloud && (
        <section className="card card-tight" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <Icon name="info" size={17} color="var(--accent)" />
            <div className="grow">
              <p className="strong small">{t('ai.notConfiguredTitle')}</p>
              <p className="tiny muted" style={{ lineHeight: 1.8 }}>{t('ai.notConfiguredText')}</p>
            </div>
          </div>
          <button type="button" className="btn btn-sm btn-block" onClick={() => go('settings')}>
            <Icon name="settings" size={15} />
            {t('ai.configure')}
          </button>
        </section>
      )}

      <div className="card card-tight" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="row between">
          <span className="strong small">{t('ai.patterns')}</span>
          <span className={cloud ? 'badge' : 'badge badge-local'}>{cloud ? t('ai.badge.cloud') : t('ai.badge.local')}</span>
        </div>
        {insights.slice(0, 3).map((i, idx) => (
          <p key={idx} className="tiny muted row" style={{ lineHeight: 1.8, alignItems: 'flex-start', gap: 6 }}>
            <Icon name={i.icon} size={15} style={{ marginTop: 3 }} />
            <span>
              <span className="strong" style={{ color: 'var(--text)' }}>{i.title}:</span> {i.text}
            </span>
          </p>
        ))}
        <p className="tiny dim">{t('ai.memoryInfo', { n: num(app.data.memories.length, lang) })}</p>
      </div>

      <div className="scroll-x">
        {QUICK_KEYS.map((key) => (
          <button key={key} type="button" className="chip" onClick={() => void send(t(key))}>
            {t(key)}
          </button>
        ))}
      </div>

      {messages.length === 0 && <div className="empty">{t('ai.empty')}</div>}

      <div className="chat">
        {messages.map((m) => (
          <div key={m.id} className={`bubble ${m.role}`}>
            {m.content}
          </div>
        ))}
        {busy && <div className="bubble ai pending">{t('ai.thinking')}</div>}
        <div ref={endRef} />
      </div>

      {messages.length > 0 && !cloud && <p className="tiny dim center">{t('ai.localNote')}</p>}

      <div className="chat-input-row">
        <textarea
          className="textarea grow"
          value={input}
          placeholder={t('ai.placeholder')}
          aria-label={t('ai.placeholder')}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send(input);
            }
          }}
        />
        <button type="button" className="send-btn" aria-label={t('ai.sendAria')} disabled={busy} onClick={() => void send(input)}>
          <Icon name="send" size={20} color="#031020" strokeWidth={2.1} />
        </button>
      </div>
    </div>
  );
}
