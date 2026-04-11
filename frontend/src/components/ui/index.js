import { useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';

// ─── StatusBadge ─────────────────────────────────────────────────────────────
//
// Accepts the raw status string from the API and renders a colored pill badge.
// Handles both underscore form ('en_cours') and spaced form ('en cours').

const STATUS_MAP = {
  'signalé':  { label: 'Signalé',  bg: '#f3f4f6', color: '#6b7280', dot: '#9ca3af' },
  'en_cours': { label: 'En cours', bg: '#fef3c7', color: '#92400e', dot: '#f59e0b' },
  'en cours': { label: 'En cours', bg: '#fef3c7', color: '#92400e', dot: '#f59e0b' },
  'résolu':   { label: 'Résolu',   bg: '#d1fae5', color: '#065f46', dot: '#10b981' },
  'payé':     { label: 'Payé',     bg: '#d1fae5', color: '#065f46', dot: '#10b981' },
  'impayé':   { label: 'Impayé',   bg: '#fef2f2', color: '#dc2626', dot: '#ef4444' },
  'libre':    { label: 'Libre',    bg: '#d1fae5', color: '#065f46', dot: '#10b981' },
  'occupé':   { label: 'Occupé',   bg: '#dbeafe', color: '#1e40af', dot: '#3b82f6' },
};

export function StatusBadge({ status }) {
  const normalized = status?.toLowerCase() ?? '';
  const cfg =
    STATUS_MAP[normalized] ??
    STATUS_MAP[normalized.replace(/\s+/g, '_')] ??
    STATUS_MAP[normalized.replace(/_/g, ' ')] ?? {
      label: status ?? '—',
      bg: '#f3f4f6',
      color: '#6b7280',
      dot: '#9ca3af',
    };

  return (
    <span style={{ ...s.badge, background: cfg.bg, color: cfg.color }}>
      <span style={{ ...s.dot, background: cfg.dot }} />
      {cfg.label}
    </span>
  );
}

// ─── LoadingSpinner ───────────────────────────────────────────────────────────
//
// Centered spinner using the app-wide #2d6a9f brand color.
// Requires the global `@keyframes spin` defined in index.css.

export function LoadingSpinner({ size = 36 }) {
  return (
    <div style={s.spinnerWrap}>
      <div
        style={{
          width: size,
          height: size,
          border: `${Math.max(3, size / 10)}px solid #e5e7eb`,
          borderTopColor: '#2d6a9f',
          borderRadius: '50%',
          animation: 'spin .7s linear infinite',
        }}
      />
    </div>
  );
}

// ─── EmptyState ───────────────────────────────────────────────────────────────
//
// Full empty-state block for lists/tables with no results.
// icon      — ReactNode displayed above the title (emoji string or SVG)
// title     — primary message (required)
// subtitle  — secondary muted line (optional)
// actionLabel + onAction — renders a primary button when both are provided

export function EmptyState({ icon, title, subtitle, actionLabel, onAction }) {
  return (
    <div style={s.emptyWrap}>
      {icon && <div style={s.emptyIcon}>{icon}</div>}
      <p style={s.emptyTitle}>{title}</p>
      {subtitle && <p style={s.emptySub}>{subtitle}</p>}
      {actionLabel && onAction && (
        <button style={s.btnPrimary} onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

// ─── ConfirmDialog ────────────────────────────────────────────────────────────
//
// Portal-based confirmation modal. Closes on Escape or backdrop click.
// title     — modal heading
// message   — body text / ReactNode
// onConfirm — called when the user clicks the destructive confirm button
// onCancel  — called on backdrop click, Escape, or the cancel button

export function ConfirmDialog({ title, message, onConfirm, onCancel }) {
  const handleKeyDown = useCallback(
    (e) => { if (e.key === 'Escape') onCancel(); },
    [onCancel]
  );

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    // Prevent body scroll while modal is open
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prev;
    };
  }, [handleKeyDown]);

  return createPortal(
    <div style={s.overlay} onClick={onCancel} role="dialog" aria-modal="true">
      <div
        style={s.dialogCard}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Warning icon */}
        <div style={s.dialogIconWrap}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none"
            stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
            <line x1="12" y1="9" x2="12" y2="13"/>
            <line x1="12" y1="17" x2="12.01" y2="17"/>
          </svg>
        </div>

        <h3 style={s.dialogTitle}>{title}</h3>
        <p style={s.dialogMessage}>{message}</p>

        <div style={s.dialogActions}>
          <button style={s.btnCancel} onClick={onCancel}>
            Annuler
          </button>
          <button style={s.btnDanger} onClick={onConfirm}>
            Confirmer
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ─── PageHeader ───────────────────────────────────────────────────────────────
//
// Consistent top-of-page header matching Dashboard / IncidentList layout.
// title    — main heading (required)
// subtitle — muted description line (optional)
// actions  — ReactNode rendered on the right (buttons, links, etc.)

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div style={s.pageHeader}>
      <div>
        <h1 style={s.pageTitle}>{title}</h1>
        {subtitle && <p style={s.pageSub}>{subtitle}</p>}
      </div>
      {actions && <div style={s.pageActions}>{actions}</div>}
    </div>
  );
}

// ─── Shared style tokens ──────────────────────────────────────────────────────

const s = {
  // StatusBadge
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '3px 10px',
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 600,
    whiteSpace: 'nowrap',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: '50%',
    flexShrink: 0,
  },

  // LoadingSpinner
  spinnerWrap: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 60,
  },

  // EmptyState
  emptyWrap: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '56px 24px',
    textAlign: 'center',
  },
  emptyIcon: {
    fontSize: 44,
    marginBottom: 14,
    lineHeight: 1,
  },
  emptyTitle: {
    margin: '0 0 6px',
    fontSize: 15,
    fontWeight: 600,
    color: '#374151',
  },
  emptySub: {
    margin: '0 0 20px',
    fontSize: 13,
    color: '#9ca3af',
    maxWidth: 320,
  },

  // ConfirmDialog
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.4)',
    backdropFilter: 'blur(2px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: 16,
  },
  dialogCard: {
    background: '#fff',
    borderRadius: 14,
    padding: '28px 32px',
    maxWidth: 420,
    width: '100%',
    boxShadow: '0 20px 60px rgba(0,0,0,0.18)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
  },
  dialogIconWrap: {
    width: 52,
    height: 52,
    borderRadius: '50%',
    background: '#fef2f2',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    flexShrink: 0,
  },
  dialogTitle: {
    margin: '0 0 8px',
    fontSize: 17,
    fontWeight: 700,
    color: '#111827',
  },
  dialogMessage: {
    margin: '0 0 24px',
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 1.55,
  },
  dialogActions: {
    display: 'flex',
    gap: 10,
    width: '100%',
  },

  // PageHeader
  pageHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 28,
    flexWrap: 'wrap',
    gap: 12,
  },
  pageTitle: {
    margin: 0,
    fontSize: 24,
    fontWeight: 700,
    color: '#111827',
  },
  pageSub: {
    margin: '4px 0 0',
    fontSize: 14,
    color: '#6b7280',
  },
  pageActions: {
    display: 'flex',
    gap: 8,
    alignItems: 'center',
    flexWrap: 'wrap',
  },

  // Shared buttons
  btnPrimary: {
    background: 'linear-gradient(135deg, #1e3a5f, #2d6a9f)',
    color: '#fff',
    border: 'none',
    borderRadius: 8,
    padding: '10px 18px',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  btnCancel: {
    flex: 1,
    background: '#fff',
    color: '#374151',
    border: '1.5px solid #d1d5db',
    borderRadius: 8,
    padding: '10px 18px',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  },
  btnDanger: {
    flex: 1,
    background: '#dc2626',
    color: '#fff',
    border: 'none',
    borderRadius: 8,
    padding: '10px 18px',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  },
};
