import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';
import type { Resources } from '../types';
import { RESOURCES, categoryOf, resourceName } from '../lib/game';
import { num } from '../lib/date';
import { useT } from '../lib/useT';
import { useAppOptional } from '../state';
import Icon from './Icon';
import CategoryIcon from './CategoryIcon';

export function ResourceIcon({ id, size = 15, color }: { id: keyof Resources; size?: number; color?: string }) {
  const info = RESOURCES.find((r) => r.id === id);
  return <Icon name={info?.iconName ?? 'cube'} size={size} color={color ?? info?.color ?? 'currentColor'} strokeWidth={1.9} />;
}

export function ResourceCell({ id, value }: { id: keyof Resources; value: number }) {
  const { lang } = useT();
  const info = RESOURCES.find((r) => r.id === id) ?? RESOURCES[0];
  return (
    <div className="resource-cell" title={resourceName(id, lang)}>
      <span className="res-icon"><ResourceIcon id={id} size={18} /></span>
      <span className="res-value" style={{ color: info.color }}>{num(value, lang)}</span>
      <span className="res-name">{resourceName(id, lang)}</span>
    </div>
  );
}

export function MissionIcon({ name, category, size = 18, color }: { name: string; category?: string; size?: number; color?: string }) {
  const app = useAppOptional();
  if (name === 'category' && category && app) {
    const cat = categoryOf(app.data, category);
    return <CategoryIcon categoryId={cat.id} color={color ?? cat.color} size={size} />;
  }
  return <Icon name={name} size={size} color={color} />;
}

export function PageHeader({
  title,
  sub,
  onBack,
  action,
}: {
  title: string;
  sub?: string;
  onBack?: () => void;
  action?: ReactNode;
}) {
  const { t } = useT();
  return (
    <header className="page-head">
      {onBack && (
        <button type="button" className="icon-back" aria-label={t('c.back')} onClick={onBack}>
          <Icon name="back" size={20} />
        </button>
      )}
      <div className="page-head-main">
        <h1 className="page-title">{title}</h1>
        {sub && <p className="page-sub">{sub}</p>}
      </div>
      {action}
    </header>
  );
}

export function ConfirmModal({
  open,
  title,
  text,
  confirmLabel,
  danger,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  text: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useT();
  if (!open) return null;
  return createPortal(
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <p>{text}</p>
        <div className="row end">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
            {t('c.cancel')}
          </button>
          <button type="button" className={danger ? 'btn btn-danger btn-sm' : 'btn btn-primary btn-sm'} onClick={onConfirm}>
            {confirmLabel ?? t('c.confirmYes')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function ResourcePills({ resources, max }: { resources: Resources; max?: number }) {
  const { lang } = useT();
  const items = RESOURCES.filter((r) => resources[r.id] > 0).slice(0, max ?? 4);
  if (items.length === 0) return null;
  return (
    <>
      {items.map((r) => (
        <span key={r.id} className={`pill pill-${r.id}`}>
          <ResourceIcon id={r.id} size={13} />
          {num(resources[r.id], lang)} {resourceName(r.id, lang)}
        </span>
      ))}
    </>
  );
}

export function RewardPills({ xp, resources }: { xp: number; resources: Resources }) {
  const { lang } = useT();
  return (
    <>
      {xp > 0 && <span className="pill pill-xp">+{num(xp, lang)} XP</span>}
      <ResourcePills resources={resources} />
    </>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
  id,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
  id?: string;
}) {
  return (
    <label className="toggle-row" htmlFor={id}>
      <span className="toggle-text">
        <span className="strong small">{label}</span>
        {hint && <span className="tiny dim" style={{ display: 'block' }}>{hint}</span>}
      </span>
      <span className="flat-switch">
        <input
          id={id}
          type="checkbox"
          role="switch"
          aria-label={label}
          className="switch"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="flat-switch-track" aria-hidden="true">
          <span className="flat-switch-thumb">
            <svg className="flat-switch-tick" viewBox="0 0 18 18" focusable="false">
              <path d="M3.5 9.2 7.2 12.6 14.5 5.5" />
            </svg>
          </span>
        </span>
      </span>
    </label>
  );
}
