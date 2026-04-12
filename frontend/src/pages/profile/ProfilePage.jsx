import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import VerificationStatusBadge from '../../components/VerificationStatusBadge';
import {
  uploadProfilePhoto,
  submitVerification,
  updateProfile,
  getProfileDetails,
} from '../../services/profileService';
import { GMAIL_ONLY_MESSAGE, isGmailAddress, normalizeEmail } from '../../utils/emailValidation';

const ROLE_LABELS = {
  admin:            'Administrateur',
  syndic:           'Syndic',
  proprietaire:     'Copropriétaire',
  'copropriétaire': 'Copropriétaire',
  locataire:        'Locataire',
  prestataire:      'Prestataire',
  comptable:        'Comptable',
};

const RESIDENT_ROLES = ['locataire', 'proprietaire', 'copropriétaire'];

export default function ProfilePage() {
  const { user, patchUser, needsVerification, verificationStatus } = useAuth();

  // ── Edit profile state ────────────────────────────────────────────────────
  const [editMode, setEditMode]       = useState(false);
  const [editName, setEditName]       = useState(user?.name ?? '');
  const [editEmail, setEditEmail]     = useState(user?.email ?? '');
  const [editSaving, setEditSaving]   = useState(false);
  const [editError, setEditError]     = useState(null);
  const [editEmailError, setEditEmailError] = useState(null);
  const [editSuccess, setEditSuccess] = useState(false);

  // ── Photo upload state ────────────────────────────────────────────────────
  const photoInputRef                       = useRef(null);
  const [photoPreview, setPhotoPreview]     = useState(user?.profile_photo_url ?? null);
  const [photoBroken, setPhotoBroken]       = useState(false);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoError, setPhotoError]         = useState(null);

  // Keep local preview in sync with context (e.g. after patchUser updates the URL)
  useEffect(() => {
    setPhotoPreview(user?.profile_photo_url ?? null);
    setPhotoBroken(false);
  }, [user?.profile_photo_url]);

  // ── CIN upload state ──────────────────────────────────────────────────────
  const rectoInputRef                           = useRef(null);
  const versoInputRef                           = useRef(null);
  const [cinRecto, setCinRecto]                 = useState(null);
  const [cinVerso, setCinVerso]                 = useState(null);
  const [cinRectoPreview, setCinRectoPreview]   = useState(null);
  const [cinVersoPreview, setCinVersoPreview]   = useState(null);
  const [cinSubmitting, setCinSubmitting]       = useState(false);
  const [cinError, setCinError]                 = useState(null);
  const [cinSuccess, setCinSuccess]             = useState(false);

  // ── Housing details state ─────────────────────────────────────────────────
  const [housing, setHousing]           = useState(null);   // null = not loaded yet
  const [housingLoading, setHousingLoading] = useState(false);

  // ── Payment preference state ──────────────────────────────────────────────
  const [autoPaymentEnabled, setAutoPaymentEnabled] = useState(Boolean(user?.auto_payment_enabled));
  const [autoPaymentSaving, setAutoPaymentSaving] = useState(false);
  const [autoPaymentMessage, setAutoPaymentMessage] = useState('');
  const [autoPaymentError, setAutoPaymentError] = useState('');

  useEffect(() => {
    const role = user?.role;
    if (!RESIDENT_ROLES.includes(role)) return;

    setHousingLoading(true);
    getProfileDetails()
      .then(({ data }) => setHousing(data.data?.housing ?? null))
      .catch(() => setHousing(null))
      .finally(() => setHousingLoading(false));
  }, [user?.role]);

  useEffect(() => {
    setAutoPaymentEnabled(Boolean(user?.auto_payment_enabled));
  }, [user?.auto_payment_enabled]);

  // ── Helpers ───────────────────────────────────────────────────────────────

  const initials = user?.name
    ? user.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
    : '?';

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);
    setPhotoBroken(false);
    const url = URL.createObjectURL(file);
    setPhotoPreview(url);
    setPhotoUploading(true);
    uploadProfilePhoto(file)
      .then(({ data }) => {
        patchUser({ profile_photo_url: data.profile_photo_url });
        setPhotoPreview(data.profile_photo_url);
      })
      .catch((err) => {
        setPhotoPreview(null);
        const msg =
          err.response?.data?.errors?.photo?.[0] ??
          err.response?.data?.message ??
          'Échec du chargement. Réessayez.';
        setPhotoError(msg);
      })
      .finally(() => setPhotoUploading(false));
  };

  const handleCinFile = (side, file) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (side === 'recto') { setCinRecto(file); setCinRectoPreview(url); }
    else                  { setCinVerso(file); setCinVersoPreview(url); }
  };

  const handleCinSubmit = async (e) => {
    e.preventDefault();
    if (!cinRecto || !cinVerso) {
      setCinError('Veuillez fournir le recto et le verso de votre CIN.');
      return;
    }
    setCinError(null);
    setCinSuccess(false);
    setCinSubmitting(true);
    try {
      await submitVerification(cinRecto, cinVerso);
      patchUser({ verification_status: 'pending_review', verification_rejection_reason: null });
      setCinSuccess(true);
      setCinRecto(null);
      setCinVerso(null);
    } catch (err) {
      setCinError(err.response?.data?.message ?? 'Une erreur est survenue.');
    } finally {
      setCinSubmitting(false);
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    const normalizedEmail = normalizeEmail(editEmail);

    if (!normalizedEmail) {
      setEditEmailError("L'email est requis.");
      setEditError(null);
      setEditSuccess(false);
      return;
    }

    if (!isGmailAddress(normalizedEmail)) {
      setEditEmailError(GMAIL_ONLY_MESSAGE);
      setEditError(null);
      setEditSuccess(false);
      return;
    }

    setEditError(null);
    setEditEmailError(null);
    setEditSuccess(false);
    setEditSaving(true);
    try {
      const { data } = await updateProfile({ name: editName.trim(), email: normalizedEmail });
      patchUser({ name: data.user.name, email: data.user.email });
      setEditName(data.user.name);
      setEditEmail(data.user.email);
      setEditMode(false);
      setEditSuccess(true);
    } catch (err) {
      const errors = err.response?.data?.errors;
      const msg = errors
        ? Object.values(errors).flat().join(' ')
        : err.response?.data?.message ?? 'Erreur lors de la sauvegarde.';
      setEditError(msg);
    } finally {
      setEditSaving(false);
    }
  };

  const handleAutoPaymentToggle = async () => {
    const nextValue = !autoPaymentEnabled;

    setAutoPaymentSaving(true);
    setAutoPaymentMessage('');
    setAutoPaymentError('');

    try {
      const { data } = await updateProfile({ auto_payment_enabled: nextValue });
      const savedValue = Boolean(data.user?.auto_payment_enabled);
      setAutoPaymentEnabled(savedValue);
      patchUser({ auto_payment_enabled: savedValue });
      setAutoPaymentMessage(savedValue
        ? 'Prélèvement automatique activé.'
        : 'Prélèvement automatique désactivé.');
    } catch (err) {
      setAutoPaymentError(err.response?.data?.message ?? 'Impossible de mettre à jour cette préférence.');
    } finally {
      setAutoPaymentSaving(false);
    }
  };

  return (
    <div style={s.page}>

      {/* ── Identity card ─────────────────────────────────────────────── */}
      <div style={s.card}>
        <div style={s.identityRow}>

          {/* Avatar / photo */}
          <div style={s.avatarWrap}>
            {photoPreview && !photoBroken ? (
              <img
                src={photoPreview}
                alt={user?.name ?? 'Profil'}
                style={s.avatarImg}
                onError={() => setPhotoBroken(true)}
              />
            ) : (
              <div style={s.avatarInitials}>{initials}</div>
            )}
            <button
              style={s.changePhotoBtn}
              onClick={() => photoInputRef.current?.click()}
              disabled={photoUploading}
              title="Changer la photo de profil"
            >
              {photoUploading ? '…' : '📷'}
            </button>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handlePhotoChange}
            />
          </div>

          {/* Identity text */}
          <div style={s.identityText}>
            <div style={s.identityName}>{user?.name}</div>
            <div style={s.identityEmail}>{user?.email}</div>
            <div style={s.identityMeta}>
              <span style={s.roleTag}>{ROLE_LABELS[user?.role] ?? user?.role}</span>
              <VerificationStatusBadge
                status={needsVerification ? verificationStatus : 'verified'}
                size="md"
              />
            </div>
          </div>

          {!editMode && (
            <button style={s.editBtn} onClick={() => { setEditMode(true); setEditSuccess(false); setEditEmailError(null); setEditError(null); }}>
              Modifier
            </button>
          )}
        </div>

        {photoError && <p style={{ ...s.msgBox, ...s.errorMsg }}>{photoError}</p>}
        {editSuccess && !editMode && (
          <p style={{ ...s.msgBox, ...s.successMsg }}>Profil mis à jour avec succès.</p>
        )}
      </div>

      {/* ── Edit profile form ──────────────────────────────────────────── */}
      {editMode && (
        <div style={s.card}>
          <h3 style={s.sectionTitle}>Modifier le profil</h3>
          <form onSubmit={handleProfileSave} style={s.form}>
            <div style={s.field}>
              <label style={s.label}>Nom complet</label>
              <input
                style={s.input}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
            </div>
            <div style={s.field}>
              <label style={s.label}>Email</label>
              <input
                style={s.input}
                type="email"
                value={editEmail}
                onChange={(e) => { setEditEmail(e.target.value); setEditEmailError(null); setEditError(null); }}
                required
              />
              {editEmailError && <p style={{ ...s.fieldError }}>{editEmailError}</p>}
            </div>
            {editError && <p style={{ ...s.msgBox, ...s.errorMsg }}>{editError}</p>}
            <div style={s.formActions}>
              <button type="button" style={s.cancelBtn} onClick={() => { setEditName(user?.name ?? ''); setEditEmail(user?.email ?? ''); setEditEmailError(null); setEditError(null); setEditMode(false); }}>
                Annuler
              </button>
              <button type="submit" style={s.submitBtn} disabled={editSaving}>
                {editSaving ? 'Enregistrement…' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Housing / lot details ──────────────────────────────────────── */}
      <HousingSection
        role={user?.role}
        housing={housing}
        loading={housingLoading}
      />

      <AutoPaymentSection
        role={user?.role}
        enabled={autoPaymentEnabled}
        saving={autoPaymentSaving}
        message={autoPaymentMessage}
        error={autoPaymentError}
        onToggle={handleAutoPaymentToggle}
      />

      {/* ── Verification status section ────────────────────────────────── */}
      {needsVerification && (
        <div style={s.card}>
          <h3 style={s.sectionTitle}>Statut de vérification</h3>
          <VerificationStatusSection
            status={verificationStatus}
            rejectionReason={user?.verification_rejection_reason}
          />
        </div>
      )}

      {/* ── CIN upload form ────────────────────────────────────────────── */}
      {needsVerification && (
        <div style={s.card}>
          <h3 style={s.sectionTitle}>
            {verificationStatus === 'rejected'
              ? 'Soumettre de nouveaux documents'
              : "Vérification d'identité"}
          </h3>

          {verificationStatus === 'pending_review' && !cinSuccess ? (
            <p style={{ ...s.msgBox, color: '#1e40af', background: '#eff6ff' }}>
              Vos documents ont été soumis et sont en cours d'examen.
            </p>
          ) : cinSuccess ? (
            <p style={{ ...s.msgBox, ...s.successMsg }}>
              Documents soumis avec succès. Votre compte est maintenant en attente de vérification.
            </p>
          ) : (
            <form onSubmit={handleCinSubmit} style={s.form}>
              <p style={s.cinHelp}>
                Veuillez fournir une photo nette du recto et du verso de votre carte d'identité nationale (CIN).
              </p>
              <div style={s.cinGrid}>
                <CinUploadSlot
                  label="CIN Recto"
                  preview={cinRectoPreview}
                  inputRef={rectoInputRef}
                  onChange={(e) => handleCinFile('recto', e.target.files?.[0])}
                />
                <CinUploadSlot
                  label="CIN Verso"
                  preview={cinVersoPreview}
                  inputRef={versoInputRef}
                  onChange={(e) => handleCinFile('verso', e.target.files?.[0])}
                />
              </div>
              {cinError && <p style={{ ...s.msgBox, ...s.errorMsg }}>{cinError}</p>}
              <button
                type="submit"
                style={s.submitBtn}
                disabled={cinSubmitting || !cinRecto || !cinVerso}
              >
                {cinSubmitting ? 'Envoi en cours…' : 'Soumettre pour vérification'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

// ── Housing section ───────────────────────────────────────────────────────────

const LOT_TYPE_LABELS = {
  appartement: 'Appartement',
  commerce:    'Commerce',
  bureau:      'Bureau',
  parking:     'Parking',
  cave:        'Cave',
};

function HousingSection({ role, housing, loading }) {
  // Only shown for roles with housing assignments
  const relevant = RESIDENT_ROLES.includes(role);
  if (!relevant) return null;

  const title = role === 'locataire' ? 'Mon logement' : 'Mes lots';

  return (
    <div style={s.card}>
      <h3 style={s.sectionTitle}>{title}</h3>

      {loading ? (
        <p style={s.emptyState}>Chargement…</p>
      ) : !housing || housing.lots.length === 0 ? (
        <div style={s.emptyStateBox}>
          <span style={{ fontSize: 28 }}>🏠</span>
          <span style={s.emptyStateText}>Aucun lot assigné pour le moment.</span>
          <span style={s.emptyStateSub}>
            Contactez votre syndic pour toute question concernant votre affectation.
          </span>
        </div>
      ) : (
        <div style={s.lotsGrid}>
          {housing.lots.map((lot) => (
            <LotCard key={lot.id_lot} lot={lot} />
          ))}
        </div>
      )}
    </div>
  );
}

function AutoPaymentSection({ role, enabled, saving, message, error, onToggle }) {
  if (!RESIDENT_ROLES.includes(role)) return null;

  return (
    <div style={s.card}>
      <div style={s.preferenceHeader}>
        <div>
          <h3 style={s.sectionTitle}>Prélèvement automatique</h3>
          <p style={s.preferenceText}>
            Si cette option est active, une demande de paiement est créée automatiquement pour chaque nouvelle charge liée à votre lot.
            Elle reste en attente de validation par le comptable.
          </p>
        </div>
        <button
          type="button"
          style={enabled ? s.preferenceButtonOn : s.preferenceButtonOff}
          onClick={onToggle}
          disabled={saving}
        >
          {saving ? 'Mise à jour…' : enabled ? 'Activé' : 'Désactivé'}
        </button>
      </div>
      {message ? <p style={{ ...s.msgBox, ...s.successMsg }}>{message}</p> : null}
      {error ? <p style={{ ...s.msgBox, ...s.errorMsg }}>{error}</p> : null}
    </div>
  );
}

function LotCard({ lot }) {
  return (
    <div style={s.lotCard}>
      <div style={s.lotHeader}>
        <span style={s.lotNumber}>Lot {lot.numero_lot}</span>
        {lot.type && (
          <span style={s.lotType}>{LOT_TYPE_LABELS[lot.type] ?? lot.type}</span>
        )}
      </div>

      {lot.immeuble && (
        <div style={s.lotImmeuble}>
          <span style={s.lotImmeubleIcon}>🏢</span>
          <div>
            <div style={s.lotImmeubleNom}>{lot.immeuble.nom}</div>
            {lot.immeuble.adresse && (
              <div style={s.lotImmeubleAddr}>{lot.immeuble.adresse}</div>
            )}
          </div>
        </div>
      )}

      <div style={s.lotMeta}>
        {lot.surface && (
          <span style={s.lotMetaItem}>{lot.surface} m²</span>
        )}
        {lot.quote_part && (
          <span style={s.lotMetaItem}>Quote-part : {lot.quote_part}</span>
        )}
        {lot.immeuble?.nombre_etages && (
          <span style={s.lotMetaItem}>{lot.immeuble.nombre_etages} étage(s)</span>
        )}
      </div>
    </div>
  );
}

// ── Verification status display ───────────────────────────────────────────────

function VerificationStatusSection({ status, rejectionReason }) {
  const cfg = {
    guest:          { icon: '⚠️', color: '#92400e', bg: '#fffbeb', title: 'Compte non vérifié',        desc: 'Soumettez votre CIN ci-dessous pour débloquer toutes les fonctionnalités.' },
    pending_review: { icon: '🕐', color: '#1e40af', bg: '#eff6ff', title: 'En cours de vérification', desc: 'Vos documents ont été reçus. Un administrateur les examinera prochainement.' },
    verified:       { icon: '✅', color: '#15803d', bg: '#f0fdf4', title: 'Compte vérifié',            desc: 'Votre identité a été confirmée. Vous avez accès à toutes les fonctionnalités.' },
    rejected:       { icon: '❌', color: '#991b1b', bg: '#fef2f2', title: 'Vérification refusée',      desc: 'Votre dossier a été refusé. Veuillez soumettre de nouveaux documents.' },
  }[status] ?? { icon: '⚠️', color: '#92400e', bg: '#fffbeb', title: 'Non vérifié', desc: '' };

  return (
    <div style={{ ...s.statusBox, background: cfg.bg, borderColor: cfg.color + '44' }}>
      <span style={{ fontSize: 22 }}>{cfg.icon}</span>
      <div>
        <div style={{ ...s.statusTitle, color: cfg.color }}>{cfg.title}</div>
        <div style={s.statusDesc}>{cfg.desc}</div>
        {status === 'rejected' && rejectionReason && (
          <div style={{ ...s.msgBox, ...s.errorMsg, marginTop: 10 }}>
            <strong>Motif :</strong> {rejectionReason}
          </div>
        )}
      </div>
    </div>
  );
}

// ── CIN upload slot ───────────────────────────────────────────────────────────

function CinUploadSlot({ label, preview, inputRef, onChange }) {
  return (
    <div style={s.cinSlot} onClick={() => inputRef.current?.click()}>
      {preview ? (
        <img src={preview} alt={label} style={s.cinPreview} />
      ) : (
        <div style={s.cinPlaceholder}>
          <span style={{ fontSize: 28 }}>🪪</span>
          <span style={s.cinPlaceholderText}>{label}</span>
          <span style={s.cinPlaceholderSub}>Cliquer pour sélectionner</span>
        </div>
      )}
      {preview && <div style={s.cinLabel}>{label} ✓</div>}
      <input ref={inputRef} type="file" accept="image/*,.pdf" style={{ display: 'none' }} onChange={onChange} />
    </div>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const s = {
  page: {
    maxWidth:      680,
    margin:        '0 auto',
    display:       'flex',
    flexDirection: 'column',
    gap:           20,
    fontFamily:    "'Segoe UI', system-ui, sans-serif",
  },
  card: {
    background:   '#fff',
    borderRadius: 14,
    boxShadow:    '0 2px 12px rgba(0,0,0,.07)',
    padding:      '24px 28px',
  },
  identityRow: {
    display:    'flex',
    alignItems: 'center',
    gap:        20,
    flexWrap:   'wrap',
  },
  avatarWrap: { position: 'relative', flexShrink: 0 },
  avatarImg: {
    width: 80, height: 80,
    borderRadius: '50%', objectFit: 'cover',
    border: '3px solid #e5e7eb',
  },
  avatarInitials: {
    width: 80, height: 80, borderRadius: '50%',
    background: 'linear-gradient(135deg, #1e3a5f, #2d6a9f)',
    color: '#fff', fontSize: 24, fontWeight: 700,
    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  changePhotoBtn: {
    position: 'absolute', bottom: 0, right: 0,
    width: 26, height: 26, borderRadius: '50%',
    border: '2px solid #fff', background: '#1e3a5f',
    cursor: 'pointer', display: 'flex', alignItems: 'center',
    justifyContent: 'center', fontSize: 13, padding: 0,
  },
  identityText: { flex: 1 },
  identityName:  { fontSize: 20, fontWeight: 700, color: '#111827', marginBottom: 2 },
  identityEmail: { fontSize: 13, color: '#6b7280', marginBottom: 8 },
  identityMeta:  { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
  roleTag: {
    display: 'inline-block', fontSize: 12, fontWeight: 600,
    padding: '3px 10px', borderRadius: 20,
    background: '#f3f4f6', color: '#374151', border: '1px solid #e5e7eb',
  },
  editBtn: {
    marginLeft: 'auto', background: 'transparent',
    border: '1.5px solid #d1d5db', borderRadius: 8,
    padding: '7px 16px', fontSize: 13, fontWeight: 500, color: '#374151', cursor: 'pointer',
  },
  sectionTitle: { margin: '0 0 16px', fontSize: 16, fontWeight: 700, color: '#111827' },
  form:   { display: 'flex', flexDirection: 'column', gap: 14 },
  field:  { display: 'flex', flexDirection: 'column', gap: 5 },
  label:  { fontSize: 13, fontWeight: 600, color: '#374151' },
  input: {
    padding: '9px 12px', borderRadius: 8,
    border: '1.5px solid #d1d5db', fontSize: 14, outline: 'none', fontFamily: 'inherit',
  },
  formActions: { display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  cancelBtn: {
    background: 'transparent', border: '1.5px solid #d1d5db', borderRadius: 8,
    padding: '8px 18px', fontSize: 13, fontWeight: 500, color: '#374151', cursor: 'pointer',
  },
  submitBtn: {
    background: '#1e3a5f', border: 'none', borderRadius: 8,
    padding: '9px 22px', fontSize: 13, fontWeight: 600, color: '#fff', cursor: 'pointer',
  },
  msgBox:     { margin: 0, padding: '8px 12px', borderRadius: 6, fontSize: 13 },
  fieldError: { margin: 0, fontSize: 12, color: '#dc2626' },
  errorMsg:   { color: '#dc2626', background: '#fef2f2' },
  successMsg: { color: '#15803d', background: '#f0fdf4' },
  preferenceHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 16,
    flexWrap: 'wrap',
  },
  preferenceText: { margin: 0, fontSize: 13, color: '#6b7280', lineHeight: 1.5, maxWidth: 460 },
  preferenceButtonOn: {
    background: '#15803d',
    border: 'none',
    borderRadius: 8,
    padding: '9px 18px',
    fontSize: 13,
    fontWeight: 700,
    color: '#fff',
    cursor: 'pointer',
  },
  preferenceButtonOff: {
    background: '#fff',
    border: '1.5px solid #d1d5db',
    borderRadius: 8,
    padding: '9px 18px',
    fontSize: 13,
    fontWeight: 700,
    color: '#374151',
    cursor: 'pointer',
  },
  emptyState: { margin: 0, fontSize: 14, color: '#9ca3af' },
  emptyStateBox: {
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    gap: 6, padding: '20px 0', textAlign: 'center',
  },
  emptyStateText: { fontSize: 14, fontWeight: 600, color: '#374151' },
  emptyStateSub:  { fontSize: 12, color: '#9ca3af', maxWidth: 320 },
  lotsGrid: { display: 'flex', flexDirection: 'column', gap: 12 },
  lotCard: {
    border: '1px solid #e5e7eb', borderRadius: 10,
    padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 8,
  },
  lotHeader: { display: 'flex', alignItems: 'center', gap: 10 },
  lotNumber: { fontSize: 15, fontWeight: 700, color: '#111827' },
  lotType: {
    fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 20,
    background: '#eff6ff', color: '#1e40af', border: '1px solid #bfdbfe',
  },
  lotImmeuble: { display: 'flex', alignItems: 'flex-start', gap: 8 },
  lotImmeubleIcon: { fontSize: 16, flexShrink: 0, marginTop: 1 },
  lotImmeubleNom:  { fontSize: 13, fontWeight: 600, color: '#374151' },
  lotImmeubleAddr: { fontSize: 12, color: '#6b7280', marginTop: 1 },
  lotMeta: { display: 'flex', gap: 10, flexWrap: 'wrap' },
  lotMetaItem: {
    fontSize: 12, color: '#6b7280',
    background: '#f9fafb', padding: '2px 8px', borderRadius: 6,
    border: '1px solid #f3f4f6',
  },
  statusBox: {
    display: 'flex', alignItems: 'flex-start', gap: 14,
    padding: '16px 18px', borderRadius: 10, border: '1px solid',
  },
  statusTitle: { fontSize: 15, fontWeight: 700, marginBottom: 4 },
  statusDesc:  { fontSize: 13, color: '#374151', lineHeight: 1.5 },
  cinHelp: { margin: '0 0 16px', fontSize: 13, color: '#6b7280', lineHeight: 1.5 },
  cinGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 },
  cinSlot: {
    border: '2px dashed #d1d5db', borderRadius: 10, minHeight: 160,
    cursor: 'pointer', overflow: 'hidden',
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    justifyContent: 'center', position: 'relative',
  },
  cinPreview: { width: '100%', height: 160, objectFit: 'cover' },
  cinPlaceholder: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: 16,
  },
  cinPlaceholderText: { fontSize: 13, fontWeight: 600, color: '#374151' },
  cinPlaceholderSub:  { fontSize: 11, color: '#9ca3af' },
  cinLabel: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    background: 'rgba(0,0,0,.55)', color: '#fff',
    fontSize: 11, fontWeight: 600, padding: '4px 10px', textAlign: 'center',
  },
};
