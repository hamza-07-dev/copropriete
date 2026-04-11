import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { createIncident, getLots } from '../../services/incidentService';
import { useAuth } from '../../context/AuthContext';

const CATEGORIES = [
  'Plomberie', 'Électricité', 'Sécurité', 'Ascenseur',
  'Nettoyage', 'Chauffage', 'Toiture', 'Façade', 'Autre',
];

export default function CreateIncident() {
  const navigate = useNavigate();
  const { isAdminOrSyndic } = useAuth();

  const [form, setForm] = useState({
    description:      '',
    categorie:        '',
    date_signalement: new Date().toISOString().slice(0, 10),
    id_lot:           '',
  });
  const [errors, setErrors]    = useState({});
  const [loading, setLoading]  = useState(false);
  const [lots, setLots]        = useState([]);
  const [lotsLoading, setLotsLoading] = useState(false);
  const [success, setSuccess]  = useState('');

  // Fetch lots for admin/syndic dropdown
  useEffect(() => {
    if (!isAdminOrSyndic) return;
    setLotsLoading(true);
    getLots()
      .then(({ data }) => setLots(data.data?.data ?? data.data ?? []))
      .catch(() => {})
      .finally(() => setLotsLoading(false));
  }, [isAdminOrSyndic]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validate = () => {
    const errs = {};
    if (!form.description.trim())     errs.description      = 'La description est requise.';
    if (!form.categorie)              errs.categorie        = 'La catégorie est requise.';
    if (!form.date_signalement)       errs.date_signalement = 'La date est requise.';
    if (!form.id_lot)                 errs.id_lot           = 'Le numéro de lot est requis.';
    else if (isNaN(Number(form.id_lot))) errs.id_lot        = 'Doit être un identifiant numérique.';
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setLoading(true);
    setErrors({});
    try {
      await createIncident({ ...form, id_lot: Number(form.id_lot) });
      setSuccess('Incident déclaré avec succès !');
      setTimeout(() => navigate('/incidents'), 1200);
    } catch (err) {
      const data = err.response?.data;
      if (data?.errors) {
        const mapped = {};
        Object.entries(data.errors).forEach(([k, msgs]) => {
          mapped[k] = Array.isArray(msgs) ? msgs[0] : msgs;
        });
        setErrors(mapped);
      } else {
        setErrors({ general: data?.message || 'Une erreur est survenue.' });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={s.page}>
      {/* Breadcrumb */}
      <div style={s.breadcrumb}>
        <Link to="/incidents" style={s.breadLink}>Incidents</Link>
        <span style={s.breadSep}>/</span>
        <span style={s.breadCurrent}>Déclarer un incident</span>
      </div>

      <div style={s.card}>
        <div style={s.cardHeader}>
          <div style={s.iconWrap}>⚠️</div>
          <div>
            <h1 style={s.title}>Déclarer un incident</h1>
            <p style={s.sub}>Remplissez les informations ci-dessous pour signaler un problème.</p>
          </div>
        </div>

        {success && <div style={s.alertSuccess}>{success}</div>}
        {errors.general && <div style={s.alertError}>{errors.general}</div>}

        <form onSubmit={handleSubmit} noValidate>
          {/* Category */}
          <div style={s.row}>
            <Field label="Catégorie *" error={errors.categorie} style={{ flex: 1 }}>
              <select
                name="categorie"
                value={form.categorie}
                onChange={handleChange}
                style={{ ...s.input, ...(errors.categorie ? s.inputErr : {}) }}
              >
                <option value="">Sélectionner une catégorie</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>

            {/* Date */}
            <Field label="Date de signalement *" error={errors.date_signalement} style={{ flex: 1 }}>
              <input
                type="date"
                name="date_signalement"
                value={form.date_signalement}
                onChange={handleChange}
                style={{ ...s.input, ...(errors.date_signalement ? s.inputErr : {}) }}
              />
            </Field>
          </div>

          {/* Lot */}
          <Field label="Lot concerné *" error={errors.id_lot}>
            {isAdminOrSyndic ? (
              <select
                name="id_lot"
                value={form.id_lot}
                onChange={handleChange}
                disabled={lotsLoading}
                style={{ ...s.input, ...(errors.id_lot ? s.inputErr : {}) }}
              >
                <option value="">
                  {lotsLoading ? 'Chargement des lots...' : 'Sélectionner un lot'}
                </option>
                {lots.map((lot) => (
                  <option key={lot.id_lot} value={lot.id_lot}>
                    Lot {lot.numero_lot} — {lot.type}
                    {lot.immeuble ? ` (${lot.immeuble.nom})` : ''}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="number"
                name="id_lot"
                value={form.id_lot}
                onChange={handleChange}
                placeholder="Ex : 12"
                min={1}
                style={{ ...s.input, ...(errors.id_lot ? s.inputErr : {}) }}
              />
            )}
          </Field>

          {/* Description */}
          <Field label="Description *" error={errors.description}>
            <textarea
              name="description"
              value={form.description}
              onChange={handleChange}
              rows={5}
              placeholder="Décrivez le problème en détail : lieu exact, symptômes, quand cela a commencé..."
              style={{ ...s.input, ...s.textarea, ...(errors.description ? s.inputErr : {}) }}
            />
          </Field>

          {/* Hint */}
          <div style={s.hint}>
            <span style={s.hintIcon}>ℹ️</span>
            L'incident sera créé avec le statut <strong>Signalé</strong> et transmis au syndic pour traitement.
          </div>

          {/* Actions */}
          <div style={s.actions}>
            <button
              type="button"
              style={s.btnSecondary}
              onClick={() => navigate('/incidents')}
              disabled={loading}
            >
              Annuler
            </button>
            <button type="submit" style={s.btnPrimary} disabled={loading}>
              {loading ? (
                <><span style={s.spinner} /> Envoi en cours...</>
              ) : (
                'Déclarer l\'incident'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, error, children, style = {} }) {
  return (
    <div style={{ ...s.fieldWrap, ...style }}>
      <label style={s.label}>{label}</label>
      {children}
      {error && <span style={s.errMsg}>{error}</span>}
    </div>
  );
}

const s = {
  page:         { padding: '32px', fontFamily: "'Segoe UI', system-ui, sans-serif", maxWidth: 760, margin: '0 auto' },
  breadcrumb:   { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 24, fontSize: 14 },
  breadLink:    { color: '#2d6a9f', textDecoration: 'none', fontWeight: 500 },
  breadSep:     { color: '#9ca3af' },
  breadCurrent: { color: '#6b7280' },
  card:         { background: '#fff', borderRadius: 16, padding: '32px', boxShadow: '0 4px 24px rgba(0,0,0,.07)', border: '1px solid #f3f4f6' },
  cardHeader:   { display: 'flex', alignItems: 'flex-start', gap: 16, marginBottom: 28, paddingBottom: 24, borderBottom: '1px solid #f3f4f6' },
  iconWrap:     { fontSize: 32, lineHeight: 1 },
  title:        { margin: 0, fontSize: 22, fontWeight: 700, color: '#111827' },
  sub:          { margin: '4px 0 0', fontSize: 14, color: '#6b7280' },
  alertSuccess: { background: '#d1fae5', border: '1px solid #6ee7b7', color: '#065f46', padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 14 },
  alertError:   { background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 14 },
  row:          { display: 'flex', gap: 16, flexWrap: 'wrap' },
  fieldWrap:    { marginBottom: 18 },
  label:        { display: 'block', fontSize: 14, fontWeight: 500, color: '#374151', marginBottom: 6 },
  input:        { width: '100%', padding: '10px 14px', fontSize: 14, border: '1.5px solid #d1d5db', borderRadius: 8, outline: 'none', boxSizing: 'border-box', color: '#111827', background: '#fff', fontFamily: 'inherit' },
  textarea:     { resize: 'vertical', minHeight: 100 },
  inputErr:     { borderColor: '#dc2626' },
  errMsg:       { fontSize: 12, color: '#dc2626', marginTop: 4, display: 'block' },
  hint:         { background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#1e40af', marginBottom: 24, display: 'flex', alignItems: 'center', gap: 8 },
  hintIcon:     { fontSize: 16 },
  actions:      { display: 'flex', justifyContent: 'flex-end', gap: 12, paddingTop: 8 },
  btnPrimary:   { background: 'linear-gradient(135deg,#1e3a5f,#2d6a9f)', color: '#fff', border: 'none', borderRadius: 8, padding: '11px 24px', fontSize: 15, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 },
  btnSecondary: { background: '#fff', color: '#374151', border: '1.5px solid #d1d5db', borderRadius: 8, padding: '11px 20px', fontSize: 14, fontWeight: 500, cursor: 'pointer' },
  spinner:      { width: 15, height: 15, border: '2px solid rgba(255,255,255,.4)', borderTopColor: '#fff', borderRadius: '50%', display: 'inline-block', animation: 'spin .6s linear infinite' },
};
