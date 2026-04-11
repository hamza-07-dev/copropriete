import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const CONFIG = {
  guest: {
    bg:     '#fffbeb',
    border: '#fbbf24',
    color:  '#92400e',
    icon:   '⚠️',
    text:   'Votre compte est limité. Veuillez compléter la vérification d\'identité pour accéder à toutes les fonctionnalités.',
    cta:    'Vérifier mon compte',
  },
  pending_review: {
    bg:     '#eff6ff',
    border: '#60a5fa',
    color:  '#1e40af',
    icon:   '🕐',
    text:   'Vos documents sont en cours de vérification par un administrateur. Vous recevrez une notification dès la décision prise.',
    cta:    null,
  },
  rejected: {
    bg:     '#fef2f2',
    border: '#f87171',
    color:  '#991b1b',
    icon:   '❌',
    text:   'Votre vérification a été refusée. Consultez votre profil pour connaître la raison et soumettre de nouveaux documents.',
    cta:    'Voir mon profil',
  },
};

export default function VerificationBanner() {
  const { needsVerification, verificationStatus } = useAuth();
  const navigate = useNavigate();

  if (!needsVerification || verificationStatus === 'verified') return null;

  const cfg = CONFIG[verificationStatus];
  if (!cfg) return null;

  return (
    <div style={{
      ...s.banner,
      background:   cfg.bg,
      borderBottom: `1px solid ${cfg.border}`,
      color:        cfg.color,
    }}>
      <span style={s.icon}>{cfg.icon}</span>
      <span style={s.text}>{cfg.text}</span>
      {cfg.cta && (
        <button
          onClick={() => navigate('/profile')}
          style={{ ...s.cta, borderColor: cfg.border, color: cfg.color }}
        >
          {cfg.cta}
        </button>
      )}
    </div>
  );
}

const s = {
  banner: {
    display:        'flex',
    alignItems:     'center',
    gap:            10,
    padding:        '10px 24px',
    fontSize:       13,
    fontFamily:     "'Segoe UI', system-ui, sans-serif",
    flexWrap:       'wrap',
  },
  icon: {
    fontSize: 16,
    flexShrink: 0,
  },
  text: {
    flex: 1,
    lineHeight: 1.4,
  },
  cta: {
    flexShrink:     0,
    background:     'transparent',
    border:         '1.5px solid',
    borderRadius:   6,
    padding:        '4px 12px',
    fontSize:       12,
    fontWeight:     600,
    cursor:         'pointer',
    whiteSpace:     'nowrap',
    transition:     'opacity .15s',
  },
};
