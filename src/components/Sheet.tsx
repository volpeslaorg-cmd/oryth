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
}

/** پنجرهٔ پایینی (Bottom Sheet) برای انتخاب‌ها و تأییدها. */
export default function Sheet({ open, title, onClose, children, footer }: SheetProps) {
  const { t } = useT();
  if (!open) return null;
  return createPortal(
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h3>{title}</h3>
          <button type="button" className="sheet-close" aria-label={t('c.close')} onClick={onClose}>
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
