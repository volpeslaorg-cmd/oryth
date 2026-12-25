import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state';
import { activeProvider, localReply } from '../lib/ai';
import { useT } from '../lib/useT';
import { PageHeader } from '../components/Common';
import Icon from '../components/Icon';
import Nav, { type Tab } from '../components/Nav';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  local?: boolean;
}

const CHAT_KEY = 'oryth:chat:v1';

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

const QUICK_COMMANDS = {
  fa: [
    { label: 'خلاصه‌امروز', command: 'خلاصه‌امروز', icon: 'chart' },
    { label: 'ماموریت‌بعدی', command: 'ماموریت‌بعدی', icon: 'target' },
    { label: 'وضعیت‌سیاره', command: 'وضعیت‌سیاره', icon: 'planet' },
    { label: 'انگیزه', command: 'انگیزه', icon: 'sparkles' },
    { label: 'راهنما', command: 'راهنما', icon: 'info' },
  ],
  en: [
    { label: 'today-summary', command: 'today-summary', icon: 'chart' },
    { label: 'next-mission', command: 'next-mission', icon: 'target' },
    { label: 'planet-status', command: 'planet-status', icon: 'planet' },
    { label: 'motivation', command: 'motivation', icon: 'sparkles' },
    { label: 'guide', command: 'guide', icon: 'info' },
  ],
};

export default function AI({
  onBack,
  navTab,
  onNavigate,
}: {
  onBack: () => void;
  navTab: Tab;
  onNavigate: (tab: Tab) => void;
}) {
  const app = useApp();
  const { t } = useT();
  const isEnglish = app.data.prefs.language === 'en';
  const [messages, setMessages] = useState<Message[]>(() => loadChat());
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const chatRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try { localStorage.setItem(CHAT_KEY, JSON.stringify(messages.slice(-30))); } catch { /* ignore */ }
  }, [messages]);

  useEffect(() => {
    const chat = chatRef.current;
    if (!chat) return;
    const scrollToLatest = () => chat.scrollTo({ top: chat.scrollHeight, behavior: 'auto' });
    const frame = window.requestAnimationFrame(scrollToLatest);
    const viewport = window.visualViewport;
    viewport?.addEventListener('resize', scrollToLatest);
    viewport?.addEventListener('scroll', scrollToLatest);
    return () => {
      window.cancelAnimationFrame(frame);
      viewport?.removeEventListener('resize', scrollToLatest);
      viewport?.removeEventListener('scroll', scrollToLatest);
    };
  }, [messages, busy]);

  const send = async (text: string) => {
    const clean = text.trim();
    if (!clean || busy) return;
    const userMsg: Message = { id: 'u-' + Date.now(), role: 'user', content: clean };
    setMessages((current) => [...current, userMsg]);
    setInput('');
    setBusy(true);
    let reply: Message;
    try {
      const provider = activeProvider(app.data.ai);
      const isGuide = /^(راهنما|راهنمای\s*(دستورات|کدها)?|guide|commands)$/i.test(clean);
      const content = isGuide
        ? localReply(clean, app.data)
        : await provider.chat({
          message: clean,
          data: app.data,
          history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        });
      reply = {
        id: 'a-' + Date.now(),
        role: 'assistant',
        content,
        local: isGuide || provider.id === 'local',
      };
    } catch {
      reply = { id: 'a-' + Date.now(), role: 'assistant', content: localReply(clean, app.data, undefined, messages.slice(-8).map((m) => ({ role: m.role, content: m.content }))), local: true };
    }
    setMessages((current) => [...current, reply]);
    setBusy(false);
  };

  const commands = isEnglish ? QUICK_COMMANDS.en : QUICK_COMMANDS.fa;

  return (
    <div className="page ai-chat-page">
      <PageHeader title={t('ai.title')} onBack={onBack} />
      <div ref={chatRef} className="chat ai-chat-only" aria-live="polite">
        {messages.length === 0 && (
          <section className="ai-chat-welcome">
            <div className="ai-chat-welcome-mark"><Icon name="sparkles" size={23} /></div>
            <strong>{isEnglish ? 'What would you like to explore?' : 'امروز از ORYTH چی می‌خوای؟'}</strong>
            <div className="ai-quick-commands">
              {commands.map((item) => (
                <button
                  key={item.command}
                  type="button"
                  className={item.command === 'راهنما' || item.command === 'guide' ? 'ai-command-chip guide' : 'ai-command-chip'}
                  disabled={busy}
                  onClick={() => void send(item.command)}
                >
                  <Icon name={item.icon} size={16} />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </section>
        )}
        {messages.map((message) => (
          <div key={message.id} className={'bubble ' + message.role}>{message.content}</div>
        ))}
        {busy && <div className="bubble ai pending">{t('ai.thinking')}</div>}
      </div>
      <div className="chat-input-row ai-chat-composer">
        <textarea
          className="textarea grow"
          value={input}
          placeholder={t('ai.placeholder')}
          aria-label={t('ai.placeholder')}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              void send(input);
            }
          }}
        />
        <button type="button" className="send-btn" aria-label={t('ai.sendAria')} disabled={busy || !input.trim()} onClick={() => void send(input)}>
          <Icon name="send" size={20} color="#031020" strokeWidth={2.1} />
        </button>
      </div>
      <Nav tab={navTab} onChange={onNavigate} />
    </div>
  );
}
