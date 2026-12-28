import { useCallback, useEffect, useMemo, useState } from 'react';
import { PageHeader } from '../components/Common';
import Icon from '../components/Icon';
import { getFreshSession, type OrythSession } from '../lib/supabase-auth';
import {
  fetchSupportInbox,
  isSupportAdmin,
  setSupportMessageStatus,
  submitSupportMessage,
  type SupportCategory,
  type SupportMessage,
  type SupportStatus,
} from '../lib/support';

const CATEGORY_OPTIONS: { id: SupportCategory; fa: string; en: string; icon: string }[] = [
  { id: 'bug', fa: 'گزارش مشکل', en: 'Bug report', icon: 'bug' },
  { id: 'criticism', fa: 'انتقاد', en: 'Criticism', icon: 'message-square-warning' },
  { id: 'suggestion', fa: 'پیشنهاد', en: 'Suggestion', icon: 'lightbulb' },
  { id: 'support', fa: 'درخواست پشتیبانی', en: 'Support request', icon: 'life-buoy' },
  { id: 'other', fa: 'سایر موارد', en: 'Other', icon: 'message-circle' },
];

const STATUS_LABELS: Record<SupportStatus, { fa: string; en: string }> = {
  new: { fa: 'جدید', en: 'New' },
  reviewing: { fa: 'در حال بررسی', en: 'Reviewing' },
  resolved: { fa: 'بررسی‌شده', en: 'Resolved' },
};

export default function Support({ onBack }: { onBack: () => void }) {
  const [session, setSession] = useState<OrythSession | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [category, setCategory] = useState<SupportCategory>('bug');
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');
  const [inbox, setInbox] = useState<SupportMessage[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [inboxError, setInboxError] = useState('');
  const [filter, setFilter] = useState<'all' | SupportStatus>('all');
  const fa = document.documentElement.lang !== 'en';

  useEffect(() => {
    let active = true;
    getFreshSession()
      .then(async (value) => {
        if (!active) return;
        setSession(value);
        if (value) {
          try {
            const admin = await isSupportAdmin(value);
            if (active) setIsAdmin(admin);
          } catch (error) {
            if (active) setNotice(error instanceof Error ? error.message : 'Could not verify administrator access.');
          }
        }
      })
      .catch((error) => { if (active) setNotice(error instanceof Error ? error.message : 'Could not verify your account.'); })
      .finally(() => { if (active) setLoadingSession(false); });
    return () => { active = false; };
  }, []);

  const loadInbox = useCallback(async (current: OrythSession) => {
    setLoadingInbox(true);
    setInboxError('');
    try {
      const rows = await fetchSupportInbox(current);
      setInbox(rows);
    } catch (error) {
      setInboxError(error instanceof Error ? error.message : 'Could not load the support inbox.');
    } finally {
      setLoadingInbox(false);
    }
  }, []);

  useEffect(() => {
    if (session && isAdmin) void loadInbox(session);
  }, [session, isAdmin, loadInbox]);

  const filteredInbox = useMemo(
    () => filter === 'all' ? inbox : inbox.filter((item) => item.status === filter),
    [inbox, filter],
  );

  const send = async () => {
    if (!session || !message.trim() || sending) return;
    setSending(true);
    setNotice('');
    try {
      await submitSupportMessage(session, category, message);
      setMessage('');
      setNotice(fa ? 'پیامت با موفقیت برای پشتیبانی ارسال شد.' : 'Your message was sent to support.');
      if (isAdmin) await loadInbox(session);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : (fa ? 'ارسال پیام ناموفق بود.' : 'Could not send your message.'));
    } finally {
      setSending(false);
    }
  };

  const changeStatus = async (item: SupportMessage, status: SupportStatus) => {
    if (!session || !isAdmin) return;
    try {
      await setSupportMessageStatus(session, item.id, status);
      setInbox((current) => current.map((row) => row.id === item.id ? { ...row, status } : row));
    } catch (error) {
      setInboxError(error instanceof Error ? error.message : 'Could not update the message.');
    }
  };

  const categoryName = (id: SupportCategory) =>
    CATEGORY_OPTIONS.find((option) => option.id === id)?.[fa ? 'fa' : 'en'] ?? id;

  return (
    <div className="page support-page">
      <PageHeader title={fa ? 'پشتیبانی و ارتباط با ما' : 'Support Center'} sub={fa ? 'پیام تو مستقیم به صندوق پشتیبانی می‌رسد.' : 'Your message goes directly to the support inbox.'} onBack={onBack} />

      <section className="card support-compose">
        <div className="support-section-title">
          <span className="support-title-icon"><Icon name="send" size={18} /></span>
          <div><strong>{fa ? 'ارسال پیام جدید' : 'Send a message'}</strong><small>{fa ? 'موضوع پیام را انتخاب کن و توضیحت را بنویس.' : 'Choose a topic and describe what happened.'}</small></div>
        </div>

        <span className="field-label" id="support-category-label">{fa ? "نوع پیام" : "Message type"}</span>
        <div className={categoryOpen ? "support-category-wrap is-open" : "support-category-wrap"}>
          <button type="button" className="support-category-trigger" aria-labelledby="support-category-label" aria-haspopup="listbox" aria-expanded={categoryOpen} onClick={() => setCategoryOpen((open) => !open)}>
            <span className="support-category-selected-icon"><Icon name={CATEGORY_OPTIONS.find((option) => option.id === category)?.icon ?? "message-circle"} size={17} /></span>
            <strong>{categoryName(category)}</strong><Icon name="chevron-down" size={17} />
          </button>
          {categoryOpen && (
            <div className="support-category-menu" role="listbox" aria-label={fa ? "انتخاب نوع پیام" : "Choose message type"}>
              {CATEGORY_OPTIONS.map((option, index) => (
                <button key={option.id} type="button" role="option" aria-selected={category === option.id} className={category === option.id ? "support-category-option selected" : "support-category-option"} style={{ animationDelay: (index * 38) + "ms" }} onClick={() => { setCategory(option.id); setCategoryOpen(false); }}>
                  <span className="support-category-option-icon"><Icon name={option.icon} size={16} /></span><span>{fa ? option.fa : option.en}</span>{category === option.id && <Icon name="check" size={16} /> }
                </button>
              ))}
            </div>
          )}
        </div>

        <label className="field-label" htmlFor="support-message">{fa ? 'متن پیام' : 'Message'}</label>
        <textarea
          id="support-message"
          className="input support-textarea"
          value={message}
          maxLength={4000}
          rows={6}
          placeholder={fa ? 'مشکل، انتقاد یا پیشنهادت رو اینجا بنویس...' : 'Write your issue, criticism, or suggestion here...'}
          onChange={(event) => setMessage(event.target.value)}
        />
        <div className="support-compose-footer">
          <small>{message.length.toLocaleString(fa ? 'fa-IR' : 'en-US')} / 4000</small>
          <button type="button" className="btn btn-primary" disabled={!session || !message.trim() || sending || loadingSession} onClick={() => void send()}>
            <Icon name={sending ? 'loader-circle' : 'send'} size={15} />
            {sending ? (fa ? 'در حال ارسال...' : 'Sending...') : (fa ? 'ارسال پیام' : 'Send message')}
          </button>
        </div>
        {notice && <p className="support-notice" role="status">{notice}</p>}
        {!loadingSession && !session && <p className="tiny muted">{fa ? 'برای ارسال پیام ابتدا وارد حساب ORYTH خودت شو.' : 'Sign in to your ORYTH account to send a message.'}</p>}
      </section>

      {isAdmin && (
        <section className="support-inbox">
          <div className="support-inbox-heading">
            <div><h2>{fa ? 'صندوق پیام‌های کاربران' : 'User support inbox'}</h2><p>{fa ? 'این بخش فقط برای حساب اصلی مدیر قابل مشاهده است.' : 'Visible only to the owner administrator account.'}</p></div>
            <span className="support-inbox-count">{inbox.length}</span>
          </div>
          <div className="support-filters" role="group" aria-label={fa ? 'فیلتر پیام‌ها' : 'Filter messages'}>
            {(['all', 'new', 'reviewing', 'resolved'] as const).map((value) => (
              <button key={value} type="button" className={filter === value ? 'active' : ''} onClick={() => setFilter(value)}>
                {value === 'all' ? (fa ? 'همه' : 'All') : STATUS_LABELS[value][fa ? 'fa' : 'en']}
              </button>
            ))}
            <button type="button" className="support-refresh" onClick={() => void loadInbox(session!)} disabled={loadingInbox}><Icon name="refresh-cw" size={14} /></button>
          </div>
          {loadingInbox ? <p className="tiny muted">{fa ? 'در حال دریافت پیام‌ها...' : 'Loading messages...'}</p> : inboxError ? <p className="support-error">{inboxError}</p> : filteredInbox.length === 0 ? <div className="support-empty"><Icon name="inbox" size={26} /><span>{fa ? 'هنوز پیامی وجود ندارد.' : 'No messages yet.'}</span></div> : (
            <div className="support-message-list">
              {filteredInbox.map((item) => (
                <article className="card support-message-card" key={item.id}>
                  <div className="support-message-meta"><strong>{categoryName(item.category)}</strong><span className={'support-status status-' + item.status}>{STATUS_LABELS[item.status][fa ? 'fa' : 'en']}</span></div>
                  <p>{item.message}</p>
                  <div className="support-message-date">{fa ? 'شناسهٔ کاربر: ' : 'User ID: '}{item.user_id.slice(0, 8)} · {new Date(item.created_at).toLocaleString(fa ? 'fa-IR' : 'en-US')}</div>
                  <div className="support-message-actions">
                    {item.status !== 'reviewing' && <button type="button" onClick={() => void changeStatus(item, 'reviewing')}>{fa ? 'در حال بررسی' : 'Mark reviewing'}</button>}
                    {item.status !== 'resolved' && <button type="button" onClick={() => void changeStatus(item, 'resolved')}>{fa ? 'بررسی شد' : 'Resolve'}</button>}
                    {item.status !== 'new' && <button type="button" onClick={() => void changeStatus(item, 'new')}>{fa ? 'بازگرداندن به جدید' : 'Reopen'}</button>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
