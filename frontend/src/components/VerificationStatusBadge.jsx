const STATUS_CONFIG = {
  guest:          { label: 'Non vérifié',          bg: '#fffbeb', color: '#92400e', border: '#fbbf24' },
  pending_review: { label: 'En cours de vérif.',   bg: '#eff6ff', color: '#1e40af', border: '#60a5fa' },
  verified:       { label: 'Vérifié',               bg: '#f0fdf4', color: '#15803d', border: '#86efac' },
  rejected:       { label: 'Refusé',                bg: '#fef2f2', color: '#991b1b', border: '#f87171' },
};

/**
 * Renders a compact colored badge for a verification_status value.
 * Props:
 *   status  – 'guest' | 'pending_review' | 'verified' | 'rejected'
 *   size    – 'sm' (default) | 'md'
 */
export default function VerificationStatusBadge({ status, size = 'sm' }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.guest;
  const fontSize = size === 'md' ? 13 : 11;
  const padding  = size === 'md' ? '4px 12px' : '2px 8px';

  return (
    <span style={{
      display:      'inline-block',
      fontSize,
      fontWeight:   600,
      padding,
      borderRadius: 20,
      background:   cfg.bg,
      color:        cfg.color,
      border:       `1px solid ${cfg.border}`,
      whiteSpace:   'nowrap',
      fontFamily:   "'Segoe UI', system-ui, sans-serif",
    }}>
      {cfg.label}
    </span>
  );
}
