import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../lib/useT';
import Icon from './Icon';

interface SheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  inline?: boolean;
}

/** پنجرهٔ پایینی (Bottom Sheet) برای انتخاب‌ها و تأییدها. */
export default function Sheet({ open, title, onClose, children, footer, inline = false }: SheetProps) {
  const { t } = useT();
  if (!open) return null;
  const content = (
    <div className={inline ? 'sheet-inline' : 'sheet-backdrop'} role={inline ? undefined : 'dialog'} aria-modal={inline ? undefined : true} aria-label={title} onClick={inline ? undefined : onClose}>
      <div className={inline ? 'sheet-inline-card' : 'sheet'} onClick={inline ? undefined : (e) => e.stopPropagation()}>
        <div className="sheet-head"><h3>{title}</h3>{!inline && <button type="button" className="sheet-close" aria-label={t('c.close')} onClick={onClose}><Icon name="close" size={18} /></button>}</div>
        <div className={inline ? 'sheet-inline-body' : 'sheet-body'}>{children}</div>
        {footer && <div className={inline ? 'sheet-inline-foot' : 'sheet-foot'}>{footer}</div>}
      </div>
    </div>
  );
  return inline ? content : createPortal(content, document.body);
}
