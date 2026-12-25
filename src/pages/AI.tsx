import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../state';
import { buildInsights, cloudReply, isCloudConfigured, localReply } from '../lib/ai';
import { faNum } from '../lib/date';
import { PageHeader } from '../components/Common';
import type { Page } from '../routes';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  local?: boolean;
}

const CHAT_KEY = 'oryth:chat:v1';
const QUICK = ['خلاصهٔ امروز', 'پیشنهاد مأموریت', 'وضعیت سیاره‌ام چطور است؟', 'انگیزه می‌خواهم'];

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
      if (cloud) {
        const history = messages.slice(-8).map((m) => ({ role: m.role, content: m.content }));
        const content = await cloudReply(clean, app.data, history);
        reply = { id: `a-${Date.now()}`, role: 'assistant', content };
      } else {
        await new Promise((r) => setTimeout(r, 250));
        reply = { id: `a-${Date.now()}`, role: 'assistant', content: localReply(clean, app.data), local: true };
      }
    } catch {
      reply = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: `اتصال به سرویس ممکن نشد؛ پاسخ محلی:\n${localReply(clean, app.data)}`,
        local: true,
      };
    }
    setMessages((m) => [...m, reply]);
    setBusy(false);
  };

  return (
    <div className="page">
      <PageHeader
        title="همراه هوشمند"
        sub={cloud ? 'متصل به سرویس · در صورت خطا حالت محلی' : 'حالت محلی · بدون نیاز به اینترنت'}
        onBack={onBack}
        action={
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => go('memory')}>
            حافظه
          </button>
        }
      />

      <div className="card card-tight" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="row between">
          <span className="strong small">تحلیل الگوها</span>
          <span className={cloud ? 'badge' : 'badge badge-local'}>{cloud ? 'سرویس متصل' : 'دستیار محلی'}</span>
        </div>
        {insights.slice(0, 3).map((i, idx) => (
          <p key={idx} className="tiny muted" style={{ lineHeight: 1.8 }}>
            <span style={{ marginInlineEnd: 5 }}>{i.icon}</span>
            <span className="strong" style={{ color: 'var(--text)' }}>{i.title}:</span> {i.text}
          </p>
        ))}
        <p className="tiny dim">
          ذخیرهٔ {faNum(app.data.memories.length)} خاطره؛ همراه فقط از همین داده‌ها استفاده می‌کند. موتور امتیازدهی جدا از همراه است.
        </p>
      </div>

      <div className="scroll-x">
        {QUICK.map((q) => (
          <button key={q} type="button" className="chip" onClick={() => send(q)}>
            {q}
          </button>
        ))}
      </div>

      {messages.length === 0 && (
        <div className="empty">
          سلام! من همراه ORYTH هستم. از من خلاصهٔ روز، تحلیل الگوها یا پیشنهاد مأموریت بپرس. برای شروع یکی از دکمه‌های بالا را بزن.
        </div>
      )}

      <div className="chat">
        {messages.map((m) => (
          <div key={m.id} className={`bubble ${m.role}`}>
            {m.content}
          </div>
        ))}
        {busy && <div className="bubble ai pending">در حال فکر کردن…</div>}
        <div ref={endRef} />
      </div>

      {messages.length > 0 && !cloud && (
        <p className="tiny dim center">پاسخ‌ها در حالت محلی و بر اساس قاعده‌های شفاف ساخته می‌شوند.</p>
      )}

      <div className="chat-input-row">
        <textarea
          className="textarea grow"
          value={input}
          placeholder="پیامت را بنویس…"
          aria-label="پیام به همراه"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send(input);
            }
          }}
        />
        <button type="button" className="send-btn" aria-label="ارسال" disabled={busy} onClick={() => void send(input)}>
          ↑
        </button>
      </div>
    </div>
  );
}
