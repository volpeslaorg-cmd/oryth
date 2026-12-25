import type { ReactNode } from 'react';
import type { Resources } from '../types';
import { RESOURCES } from '../lib/game';
import { faNum } from '../lib/date';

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
  return (
    <header className="page-head">
      {onBack && (
        <button type="button" className="icon-back" aria-label="بازگشت" onClick={onBack}>
          ‹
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
  confirmLabel = 'بله، انجام بده',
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
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <p>{text}</p>
        <div className="row end">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
            انصراف
          </button>
          <button type="button" className={danger ? 'btn btn-danger btn-sm' : 'btn btn-primary btn-sm'} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ResourcePills({ resources, max }: { resources: Resources; max?: number }) {
  const items = RESOURCES.filter((r) => resources[r.id] > 0).slice(0, max ?? 4);
  if (items.length === 0) return null;
  return (
    <>
      {items.map((r) => (
        <span key={r.id} className={`pill pill-${r.id}`}>
          <span style={{ color: r.color }}>{r.icon}</span>
          {faNum(resources[r.id])} {r.name}
        </span>
      ))}
    </>
  );
}

export function RewardPills({ xp, resources }: { xp: number; resources: Resources }) {
  return (
    <>
      {xp > 0 && <span className="pill pill-xp">+{faNum(xp)} XP</span>}
      <ResourcePills resources={resources} />
    </>
  );
}
