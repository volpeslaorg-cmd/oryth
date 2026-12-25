import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state';
import { activeProvider, localReply } from '../lib/ai';
import { useT } from '../lib/useT';
import { PageHeader } from '../components/Common';
import Icon from '../components/Icon';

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

export default function AI({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const { t } = useT();
  const [messages, setMessages] = useState<Message[]>(() => loadChat());
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const chatRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try { localStorage.setItem(CHAT_KEY, JSON.stringify(messages.slice(-30))); } catch { /* ignore */ }
  }, [messages]);

  useEffect(() => {
    const chat = chatRef.current;
    if (chat) chat.scrollTo({ top: chat.scrollHeight, behavior: 'auto' });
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
      const history = provider.id === 'local' ? [] : messages.slice(-8).map((m) => ({ role: m.role, content: m.content }));
      const content = await provider.chat({ message: clean, data: app.data, history });
      reply = { id: 'a-' + Date.now(), role: 'assistant', content, local: provider.id === 'local' };
    } catch {
      reply = { id: 'a-' + Date.now(), role: 'assistant', content: localReply(clean, app.data), local: true };
    }
    setMessages((current) => [...current, reply]);
    setBusy(false);
  };

  return (
    <div className="page ai-chat-page">
      <PageHeader title={t('ai.title')} onBack={onBack} />
      <div ref={chatRef} className="chat ai-chat-only">
        {messages.length === 0 && <div className="empty">{t('ai.empty')}</div>}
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
        <button type="button" className="send-btn" aria-label={t('ai.sendAria')} disabled={busy} onClick={() => void send(input)}>
          <Icon name="send" size={20} color="#031020" strokeWidth={2.1} />
        </button>
      </div>
    </div>
  );
}
