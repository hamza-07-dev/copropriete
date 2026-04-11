import { useState, useEffect, useCallback } from 'react';
import VerificationStatusBadge from '../../components/VerificationStatusBadge';
import {
  getVerifications,
  getVerificationDetail,
  approveVerification,
  rejectVerification,
} from '../../services/profileService';

const STATUS_TABS = [
  { key: 'pending_review', label: 'En attente' },
  { key: 'rejected',       label: 'Refusés' },
  { key: 'verified',       label: 'Approuvés' },
  { key: 'all',            label: 'Tous' },
];

const ROLE_LABELS = {
  proprietaire:   'Copropriétaire',
  'copropriétaire': 'Copropriétaire',
  locataire:      'Locataire',
  prestataire:    'Prestataire',
};

export default function VerificationListPage() {
  const [status, setStatus]       = useState('pending_review');
  const [search, setSearch]       = useState('');
  const [users, setUsers]         = useState([]);
  const [loading, setLoading]     = useState(true);
  const [selectedUser, setSelectedUser] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [actionMsg, setActionMsg] = useState(null);

  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await getVerifications({ status, search });
      setUsers(data.data?.data ?? data.data ?? []);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const openDetail = async (userId) => {
    setSelectedUser(null);
    setShowRejectForm(false);
    setRejectReason('');
    setActionMsg(null);
    setDetailLoading(true);
    try {
      const { data } = await getVerificationDetail(userId);
      setSelectedUser(data.data);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!selectedUser) return;
    setActionLoading(true);
    setActionMsg(null);
    try {
      await approveVerification(selectedUser.id);
      setActionMsg({ type: 'success', text: 'Compte approuvé avec succès.' });
      setSelectedUser((prev) => prev ? { ...prev, verification_status: 'verified' } : prev);
      fetchList();
    } catch (err) {
      setActionMsg({ type: 'error', text: err.response?.data?.message ?? 'Erreur.' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!selectedUser || !rejectReason.trim()) return;
    setActionLoading(true);
    setActionMsg(null);
    try {
      await rejectVerification(selectedUser.id, rejectReason);
      setActionMsg({ type: 'success', text: 'Vérification refusée.' });
      setSelectedUser((prev) => prev ? { ...prev, verification_status: 'rejected', verification_rejection_reason: rejectReason } : prev);
      setShowRejectForm(false);
      fetchList();
    } catch (err) {
      setActionMsg({ type: 'error', text: err.response?.data?.message ?? 'Erreur.' });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div style={s.page}>
      <h2 style={s.pageTitle}>Vérification des comptes</h2>

      {/* ── Tabs ──────────────────────────────────────────────────────── */}
      <div style={s.tabs}>
        {STATUS_TABS.map((t) => (
          <button
            key={t.key}
            style={{ ...s.tab, ...(status === t.key ? s.tabActive : {}) }}
            onClick={() => { setStatus(t.key); setSelectedUser(null); }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Search ────────────────────────────────────────────────────── */}
      <input
        style={s.searchInput}
        placeholder="Rechercher par nom ou email…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div style={s.layout}>

        {/* ── User list ──────────────────────────────────────────────── */}
        <div style={s.list}>
          {loading ? (
            <div style={s.empty}>Chargement…</div>
          ) : users.length === 0 ? (
            <div style={s.empty}>Aucun compte à afficher.</div>
          ) : (
            users.map((u) => (
              <div
                key={u.id}
                style={{
                  ...s.userCard,
                  ...(selectedUser?.id === u.id ? s.userCardActive : {}),
                }}
                onClick={() => openDetail(u.id)}
              >
                <div style={s.userCardInitials}>{u.name?.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</div>
                <div style={s.userCardInfo}>
                  <div style={s.userCardName}>{u.name}</div>
                  <div style={s.userCardEmail}>{u.email}</div>
                  <div style={s.userCardRole}>{ROLE_LABELS[u.role] ?? u.role}</div>
                </div>
                <div>
                  <VerificationStatusBadge status={u.verification_status} />
                </div>
              </div>
            ))
          )}
        </div>

        {/* ── Detail panel ───────────────────────────────────────────── */}
        <div style={s.detail}>
          {detailLoading ? (
            <div style={s.empty}>Chargement des détails…</div>
          ) : !selectedUser ? (
            <div style={s.empty}>Sélectionnez un compte pour le réviser.</div>
          ) : (
            <DetailPanel
              user={selectedUser}
              actionLoading={actionLoading}
              actionMsg={actionMsg}
              showRejectForm={showRejectForm}
              setShowRejectForm={setShowRejectForm}
              rejectReason={rejectReason}
              setRejectReason={setRejectReason}
              onApprove={handleApprove}
              onReject={handleReject}
            />
          )}
        </div>

      </div>
    </div>
  );
}

// ── Detail panel ──────────────────────────────────────────────────────────────

function DetailPanel({
  user,
  actionLoading,
  actionMsg,
  showRejectForm,
  setShowRejectForm,
  rejectReason,
  setRejectReason,
  onApprove,
  onReject,
}) {
  const token = localStorage.getItem('auth_token');
  const isPending = user.verification_status === 'pending_review';

  return (
    <div style={s.detailInner}>
      {/* User identity */}
      <div style={s.detailHeader}>
        <div style={s.detailInitials}>
          {user.name?.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}
        </div>
        <div>
          <div style={s.detailName}>{user.name}</div>
          <div style={s.detailEmail}>{user.email}</div>
          <div style={{ marginTop: 6, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={s.roleTag}>{ROLE_LABELS[user.role] ?? user.role}</span>
            <VerificationStatusBadge status={user.verification_status} size="md" />
          </div>
        </div>
      </div>

      {user.verification_submitted_at && (
        <div style={s.metaRow}>
          <span style={s.metaLabel}>Soumis le</span>
          <span>{new Date(user.verification_submitted_at).toLocaleDateString('fr-FR', { dateStyle: 'medium' })}</span>
        </div>
      )}
      {user.verification_reviewed_at && (
        <div style={s.metaRow}>
          <span style={s.metaLabel}>Examiné le</span>
          <span>{new Date(user.verification_reviewed_at).toLocaleDateString('fr-FR', { dateStyle: 'medium' })}</span>
        </div>
      )}
      {user.verification_rejection_reason && (
        <div style={s.rejectionBox}>
          <strong>Motif de refus :</strong> {user.verification_rejection_reason}
        </div>
      )}

      {/* CIN images */}
      <div style={s.cinSection}>
        <div style={s.cinTitle}>Documents CIN</div>
        <div style={s.cinGrid}>
          <CinImage
            label="Recto"
            url={user.cin_recto_url}
            hasDoc={user.has_cin_recto}
            token={token}
          />
          <CinImage
            label="Verso"
            url={user.cin_verso_url}
            hasDoc={user.has_cin_verso}
            token={token}
          />
        </div>
      </div>

      {/* Action buttons */}
      {isPending && (
        <div style={s.actions}>
          <button
            style={s.approveBtn}
            disabled={actionLoading}
            onClick={onApprove}
          >
            {actionLoading ? '…' : '✓ Approuver'}
          </button>
          <button
            style={s.rejectBtn}
            disabled={actionLoading}
            onClick={() => setShowRejectForm(!showRejectForm)}
          >
            ✗ Refuser
          </button>
        </div>
      )}

      {showRejectForm && (
        <div style={s.rejectForm}>
          <label style={s.rejectLabel}>Motif du refus (obligatoire)</label>
          <textarea
            style={s.rejectTextarea}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Expliquez pourquoi les documents sont insuffisants…"
            rows={3}
          />
          <button
            style={s.rejectSubmitBtn}
            onClick={onReject}
            disabled={actionLoading || rejectReason.trim().length < 10}
          >
            {actionLoading ? 'Envoi…' : 'Confirmer le refus'}
          </button>
        </div>
      )}

      {actionMsg && (
        <p style={actionMsg.type === 'success' ? s.successMsg : s.errorMsg}>
          {actionMsg.text}
        </p>
      )}
    </div>
  );
}

// ── CIN image display ─────────────────────────────────────────────────────────

function CinImage({ label, url, hasDoc, token }) {

  if (!hasDoc) {
    return (
      <div style={s.cinSlot}>
        <div style={s.cinSlotEmpty}>
          <span style={{ fontSize: 24 }}>🪪</span>
          <span style={s.cinSlotLabel}>{label}</span>
          <span style={{ fontSize: 11, color: '#9ca3af' }}>Non fourni</span>
        </div>
      </div>
    );
  }

  // We fetch the image by adding the Authorization header.
  // The simplest approach for display: use a regular img tag with the URL.
  // Since this is a same-origin API call, cookies/session won't work without
  // extra setup. Instead we load the image via fetch and create an object URL.
  return <AuthorizedImage label={label} url={url} token={token} />;
}

function AuthorizedImage({ label, url, token }) {
  const [src, setSrc]         = useState(null);
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    if (!url) return;
    let objectUrl = null;
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => res.blob())
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => setErrored(true));

    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, token]);

  return (
    <div style={s.cinSlot}>
      {!src && !errored && (
        <div style={s.cinSlotEmpty}>
          <span style={s.cinSlotLabel}>{label}</span>
          <span style={{ fontSize: 11, color: '#9ca3af' }}>Chargement…</span>
        </div>
      )}
      {errored && (
        <div style={s.cinSlotEmpty}>
          <span style={s.cinSlotLabel}>{label}</span>
          <span style={{ fontSize: 11, color: '#dc2626' }}>Erreur de chargement</span>
        </div>
      )}
      {src && (
        <>
          <img src={src} alt={label} style={s.cinImg} />
          <div style={s.cinImgLabel}>{label}</div>
        </>
      )}
    </div>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const s = {
  page: {
    fontFamily: "'Segoe UI', system-ui, sans-serif",
  },
  pageTitle: {
    margin:       '0 0 20px',
    fontSize:     22,
    fontWeight:   700,
    color:        '#111827',
  },
  tabs: {
    display:      'flex',
    gap:          4,
    marginBottom: 16,
    borderBottom: '1px solid #e5e7eb',
    paddingBottom: 0,
  },
  tab: {
    background:   'none',
    border:       'none',
    padding:      '8px 16px',
    fontSize:     13,
    fontWeight:   500,
    color:        '#6b7280',
    cursor:       'pointer',
    borderBottom: '2px solid transparent',
    marginBottom: -1,
    transition:   'color .15s',
  },
  tabActive: {
    color:        '#1e3a5f',
    fontWeight:   700,
    borderBottom: '2px solid #1e3a5f',
  },
  searchInput: {
    width:        '100%',
    maxWidth:     340,
    padding:      '8px 12px',
    borderRadius: 8,
    border:       '1.5px solid #d1d5db',
    fontSize:     13,
    outline:      'none',
    marginBottom: 20,
    fontFamily:   'inherit',
    boxSizing:    'border-box',
  },
  layout: {
    display:             'grid',
    gridTemplateColumns: '340px 1fr',
    gap:                 20,
    alignItems:          'start',
  },
  list: {
    display:       'flex',
    flexDirection: 'column',
    gap:           8,
  },
  empty: {
    padding:  24,
    color:    '#9ca3af',
    fontSize: 14,
    textAlign: 'center',
  },
  userCard: {
    display:      'flex',
    alignItems:   'center',
    gap:          12,
    padding:      '12px 14px',
    background:   '#fff',
    borderRadius: 10,
    boxShadow:    '0 1px 6px rgba(0,0,0,.06)',
    cursor:       'pointer',
    border:       '2px solid transparent',
    transition:   'border-color .15s',
  },
  userCardActive: {
    borderColor: '#1e3a5f',
  },
  userCardInitials: {
    width:        38,
    height:       38,
    borderRadius: '50%',
    background:   'linear-gradient(135deg, #1e3a5f, #2d6a9f)',
    color:        '#fff',
    fontSize:     13,
    fontWeight:   700,
    display:      'flex',
    alignItems:   'center',
    justifyContent: 'center',
    flexShrink:   0,
  },
  userCardInfo: {
    flex: 1,
    minWidth: 0,
  },
  userCardName: {
    fontSize:    14,
    fontWeight:  600,
    color:       '#111827',
    whiteSpace:  'nowrap',
    overflow:    'hidden',
    textOverflow: 'ellipsis',
  },
  userCardEmail: {
    fontSize:  12,
    color:     '#6b7280',
    whiteSpace: 'nowrap',
    overflow:  'hidden',
    textOverflow: 'ellipsis',
  },
  userCardRole: {
    fontSize:  11,
    color:     '#9ca3af',
    marginTop: 1,
  },
  detail: {
    background:   '#fff',
    borderRadius: 14,
    boxShadow:    '0 2px 12px rgba(0,0,0,.07)',
    minHeight:    300,
    overflow:     'hidden',
  },
  detailInner: {
    padding: '24px 28px',
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  detailHeader: {
    display:    'flex',
    alignItems: 'flex-start',
    gap:        16,
  },
  detailInitials: {
    width:        52,
    height:       52,
    borderRadius: '50%',
    background:   'linear-gradient(135deg, #1e3a5f, #2d6a9f)',
    color:        '#fff',
    fontSize:     18,
    fontWeight:   700,
    display:      'flex',
    alignItems:   'center',
    justifyContent: 'center',
    flexShrink:   0,
  },
  detailName: {
    fontSize:   18,
    fontWeight: 700,
    color:      '#111827',
  },
  detailEmail: {
    fontSize: 13,
    color:    '#6b7280',
    marginTop: 2,
  },
  roleTag: {
    display:      'inline-block',
    fontSize:     11,
    fontWeight:   600,
    padding:      '2px 8px',
    borderRadius: 20,
    background:   '#f3f4f6',
    color:        '#374151',
    border:       '1px solid #e5e7eb',
  },
  metaRow: {
    display:   'flex',
    gap:       10,
    fontSize:  13,
    color:     '#374151',
  },
  metaLabel: {
    fontWeight: 600,
    color:      '#6b7280',
    minWidth:   90,
  },
  rejectionBox: {
    fontSize:     13,
    color:        '#991b1b',
    background:   '#fef2f2',
    padding:      '10px 14px',
    borderRadius: 8,
    lineHeight:   1.5,
  },
  cinSection: {},
  cinTitle: {
    fontSize:    14,
    fontWeight:  700,
    color:       '#374151',
    marginBottom: 12,
  },
  cinGrid: {
    display:             'grid',
    gridTemplateColumns: '1fr 1fr',
    gap:                 12,
  },
  cinSlot: {
    border:       '1px solid #e5e7eb',
    borderRadius: 10,
    overflow:     'hidden',
    minHeight:    140,
    display:      'flex',
    flexDirection: 'column',
    position:     'relative',
  },
  cinSlotEmpty: {
    flex:           1,
    display:        'flex',
    flexDirection:  'column',
    alignItems:     'center',
    justifyContent: 'center',
    gap:            4,
    padding:        12,
  },
  cinSlotLabel: {
    fontSize:  12,
    fontWeight: 600,
    color:      '#374151',
  },
  cinImg: {
    width:     '100%',
    height:    160,
    objectFit: 'cover',
  },
  cinImgLabel: {
    fontSize:   11,
    fontWeight: 600,
    color:      '#fff',
    background: 'rgba(0,0,0,.5)',
    padding:    '3px 8px',
    textAlign:  'center',
  },
  actions: {
    display:  'flex',
    gap:      10,
  },
  approveBtn: {
    background:   '#15803d',
    color:        '#fff',
    border:       'none',
    borderRadius: 8,
    padding:      '9px 20px',
    fontSize:     13,
    fontWeight:   600,
    cursor:       'pointer',
  },
  rejectBtn: {
    background:   'transparent',
    color:        '#dc2626',
    border:       '1.5px solid #dc2626',
    borderRadius: 8,
    padding:      '9px 20px',
    fontSize:     13,
    fontWeight:   600,
    cursor:       'pointer',
  },
  rejectForm: {
    display:       'flex',
    flexDirection: 'column',
    gap:           8,
    padding:       '14px 16px',
    background:    '#fef2f2',
    borderRadius:  10,
  },
  rejectLabel: {
    fontSize:   13,
    fontWeight: 600,
    color:      '#991b1b',
  },
  rejectTextarea: {
    padding:      '8px 10px',
    borderRadius: 7,
    border:       '1.5px solid #f87171',
    fontSize:     13,
    fontFamily:   'inherit',
    resize:       'vertical',
    outline:      'none',
  },
  rejectSubmitBtn: {
    alignSelf:    'flex-start',
    background:   '#dc2626',
    color:        '#fff',
    border:       'none',
    borderRadius: 7,
    padding:      '8px 16px',
    fontSize:     13,
    fontWeight:   600,
    cursor:       'pointer',
  },
  successMsg: {
    margin:     0,
    fontSize:   13,
    color:      '#15803d',
    background: '#f0fdf4',
    padding:    '8px 12px',
    borderRadius: 6,
  },
  errorMsg: {
    margin:     0,
    fontSize:   13,
    color:      '#dc2626',
    background: '#fef2f2',
    padding:    '8px 12px',
    borderRadius: 6,
  },
};
