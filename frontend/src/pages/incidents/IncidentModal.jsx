import { useEffect, useRef, useState } from 'react';
import api from '../../services/api';

/* ── static config ── */
const CATEGORIES = [
  {
    value: 'Plomberie', icon: (
      <svg viewBox="0 0 24 24"><path d="M12 22a8 8 0 0 1-8-8c0-4 4-10 8-14 4 4 8 10 8 14a8 8 0 0 1-8 8z"/></svg>
    ),
  },
  {
    value: 'Électricité', icon: (
      <svg viewBox="0 0 24 24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
    ),
  },
  {
    value: 'Sécurité', icon: (
      <svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
    ),
  },
  {
    value: 'Nettoyage', icon: (
      <svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
    ),
  },
  {
    value: 'Structure', icon: (
      <svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
    ),
  },
  {
    value: 'Divers', icon: (
      <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
    ),
  },
];

const PRIORITIES = [
  { value: 'urgente', label: 'Urgente', dot: '#E24B4A', cls: 'inc-p-urg' },
  { value: 'haute',   label: 'Haute',   dot: '#EF9F27', cls: 'inc-p-hau' },
  { value: 'normale', label: 'Normale', dot: '#378ADD', cls: 'inc-p-nor' },
  { value: 'basse',   label: 'Basse',   dot: '#888780', cls: 'inc-p-bas' },
];

const STATUTS = [
  { value: 'signalé',  label: 'Signalé'  },
  { value: 'en_cours', label: 'En cours' },
  { value: 'en_attente_validation_admin', label: 'Validation admin' },
  { value: 'correction_demandee', label: 'Correction demandée' },
  { value: 'résolu',   label: 'Résolu'   },
];

const EMPTY = {
  titre:            '',
  description:      '',
  categorie:        '',
  priorite:         'normale',
  date_signalement: new Date().toISOString().slice(0, 10),
  id_immeuble:      '',
  id_lot:           '',
  statut:           'signalé',
};

const MAX_DESC = 500;

export default function IncidentModal({ open, incident, isAdminOrSyndic, loading, errors, onClose, onSubmit }) {
  const isEdit = Boolean(incident);

  /* ── form state ── */
  const [form, setForm]         = useState(EMPTY);
  const [immeubles, setImmeubles] = useState([]);
  const [lots, setLots]         = useState([]);
  const [lotsLoading, setLotsLoading] = useState(false);
  const overlayRef              = useRef(null);

  /* ── load immeubles once when modal opens ── */
  useEffect(() => {
    if (!open) return;
    api.get('/immeubles?per_page=200')
      .then((res) => {
        const data = res.data?.data;
        setImmeubles(data?.data ?? (Array.isArray(data) ? data : []));
      })
      .catch(() => setImmeubles([]));
  }, [open]);

  /* ── load lots when immeuble changes ── */
  useEffect(() => {
    const id = form.id_immeuble;
    if (!id) { setLots([]); return; }
    setLotsLoading(true);
    api.get(`/immeubles/${id}/lots`)
      .then((res) => {
        const data = res.data?.data;
        setLots(data?.data ?? (Array.isArray(data) ? data : []));
      })
      .catch(() => setLots([]))
      .finally(() => setLotsLoading(false));
  }, [form.id_immeuble]);

  /* ── sync form on open / incident change ── */
  useEffect(() => {
    if (!open) return;
    if (isEdit && incident) {
      setForm({
        titre:            incident.titre            || '',
        description:      incident.description      || '',
        categorie:        incident.categorie         || '',
        priorite:         incident.priorite          || 'normale',
        date_signalement: incident.date_signalement
          ? incident.date_signalement.slice(0, 10)
          : new Date().toISOString().slice(0, 10),
        id_immeuble:      incident.lot?.id_immeuble != null
          ? String(incident.lot.id_immeuble) : '',
        id_lot:           incident.id_lot != null ? String(incident.id_lot) : '',
        statut:           incident.statut || 'signalé',
      });
    } else {
      setForm({ ...EMPTY, date_signalement: new Date().toISOString().slice(0, 10) });
    }
  }, [open, incident, isEdit]);

  /* ── ESC to close ── */
  useEffect(() => {
    if (!open) return;
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onClose]);

  /* ── guard ── */
  if (!open) return null;

  /* ── handlers ── */
  const set = (key, val) => setForm((p) => ({ ...p, [key]: val }));

  const handleOverlayClick = (e) => {
    if (e.target === overlayRef.current) onClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      titre:            form.titre,
      description:      form.description,
      categorie:        form.categorie,
      priorite:         form.priorite,
      date_signalement: form.date_signalement,
      id_lot:           Number(form.id_lot) || undefined,
    };
    if (isEdit && isAdminOrSyndic) payload.statut = form.statut;
    onSubmit(payload);
  };

  const title    = isEdit ? 'Modifier l\'incident' : 'Nouveau signalement d\'incident';
  const subtitle = isEdit
    ? 'Mettez à jour les informations de l\'incident.'
    : 'Renseignez les informations pour alerter le syndic';

  const descLen = form.description.length;

  return (
    <div
      className="inc-overlay"
      role="presentation"
      ref={overlayRef}
      onClick={handleOverlayClick}
    >
      <div
        className="inc-modal inc-form-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        {/* ── Header ── */}
        <div className="inc-fc-hd">
          <div className="inc-fc-icon">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
          </div>
          <div>
            <div className="inc-fc-title">{title}</div>
            <div className="inc-fc-sub">{subtitle}</div>
          </div>
          <button
            className="inc-modal-close"
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            style={{ marginLeft: 'auto' }}
          >×</button>
        </div>

        {/* ── Body ── */}
        <form id="inc-form" onSubmit={handleSubmit}>
          <div className="inc-fc-body">

            {errors.general && (
              <div className="inc-modal-alert">{errors.general}</div>
            )}

            {/* ── Localisation ── */}
            <div>
              <div className="inc-sec-lbl">Localisation</div>
              <div className="inc-grid2">
                {/* Immeuble */}
                <div className="inc-fg">
                  <label>Immeuble <span className="inc-req">*</span></label>
                  <div className="inc-sel-wrap">
                    <select
                      value={form.id_immeuble}
                      onChange={(e) => { set('id_immeuble', e.target.value); set('id_lot', ''); }}
                      required
                    >
                      <option value="">Sélectionner un immeuble</option>
                      {immeubles.map((imm) => (
                        <option key={imm.id_immeuble} value={imm.id_immeuble}>
                          {imm.nom}
                        </option>
                      ))}
                    </select>
                    <svg className="inc-sel-arr" viewBox="0 0 24 24" aria-hidden="true">
                      <polyline points="6 9 12 15 18 9"/>
                    </svg>
                  </div>
                  {errors.id_immeuble && <small>{errors.id_immeuble}</small>}
                </div>

                {/* Lot */}
                <div className="inc-fg">
                  <label>Lot / Espace <span className="inc-req">*</span></label>
                  <div className="inc-sel-wrap">
                    <select
                      value={form.id_lot}
                      onChange={(e) => set('id_lot', e.target.value)}
                      required
                      disabled={!form.id_immeuble || lotsLoading}
                    >
                      <option value="">
                        {lotsLoading ? 'Chargement…' : form.id_immeuble ? 'Sélectionner un lot' : 'Choisir d\'abord un immeuble'}
                      </option>
                      {lots.map((lot) => (
                        <option key={lot.id_lot} value={lot.id_lot}>
                          Lot {lot.numero_lot}{lot.type ? ` — ${lot.type}` : ''}
                        </option>
                      ))}
                    </select>
                    <svg className="inc-sel-arr" viewBox="0 0 24 24" aria-hidden="true">
                      <polyline points="6 9 12 15 18 9"/>
                    </svg>
                  </div>
                  {errors.id_lot && <small>{errors.id_lot}</small>}
                </div>
              </div>
            </div>

            {/* ── Catégorie ── */}
            <div>
              <div className="inc-sec-lbl">Catégorie <span className="inc-req">*</span></div>
              <div className="inc-cat-grid">
                {CATEGORIES.map(({ value, icon }) => (
                  <div
                    key={value}
                    className={`inc-cat-opt${form.categorie === value ? ' sel' : ''}`}
                    role="radio"
                    aria-checked={form.categorie === value}
                    tabIndex={0}
                    onClick={() => set('categorie', value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set('categorie', value); } }}
                  >
                    <div className="inc-co-icon">{icon}</div>
                    <span className="inc-co-name">{value}</span>
                  </div>
                ))}
              </div>
              {errors.categorie && <small style={{ color: '#b91c1c', fontSize: 11 }}>{errors.categorie}</small>}
            </div>

            {/* ── Priorité ── */}
            <div>
              <div className="inc-sec-lbl">Priorité</div>
              <div className="inc-prio-row">
                {PRIORITIES.map(({ value, label, dot, cls }) => (
                  <div
                    key={value}
                    className={`inc-prio-opt ${cls}${form.priorite === value ? ' sel' : ''}`}
                    role="radio"
                    aria-checked={form.priorite === value}
                    tabIndex={0}
                    onClick={() => set('priorite', value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set('priorite', value); } }}
                  >
                    <div className="inc-prio-dot" style={{ background: dot }} />
                    {label}
                  </div>
                ))}
              </div>
            </div>

            {/* ── Statut (edit + admin/syndic only) ── */}
            {isEdit && isAdminOrSyndic && (
              <div>
                <div className="inc-sec-lbl">Statut</div>
                <div className="inc-sel-wrap">
                  <select
                    value={form.statut}
                    onChange={(e) => set('statut', e.target.value)}
                  >
                    {STATUTS.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                  <svg className="inc-sel-arr" viewBox="0 0 24 24" aria-hidden="true">
                    <polyline points="6 9 12 15 18 9"/>
                  </svg>
                </div>
              </div>
            )}

            {/* ── Détails ── */}
            <div>
              <div className="inc-sec-lbl">Détails</div>

              {/* Titre */}
              <div className="inc-fg" style={{ marginBottom: 14 }}>
                <label>Titre de l'incident <span className="inc-req">*</span></label>
                <div className="inc-iw">
                  <svg className="inc-ii" viewBox="0 0 24 24" aria-hidden="true">
                    <line x1="8" y1="6" x2="21" y2="6"/>
                    <line x1="8" y1="12" x2="21" y2="12"/>
                    <line x1="8" y1="18" x2="21" y2="18"/>
                    <line x1="3" y1="6" x2="3.01" y2="6"/>
                    <line x1="3" y1="12" x2="3.01" y2="12"/>
                    <line x1="3" y1="18" x2="3.01" y2="18"/>
                  </svg>
                  <input
                    className={`inc-fi${errors.titre ? ' inc-field-err' : ''}`}
                    type="text"
                    value={form.titre}
                    onChange={(e) => set('titre', e.target.value)}
                    placeholder="Ex : Fuite d'eau dans la salle de bain"
                    required
                  />
                </div>
                {errors.titre && <small style={{ color: '#b91c1c', fontSize: 11 }}>{errors.titre}</small>}
              </div>

              {/* Date */}
              <div className="inc-fg" style={{ marginBottom: 14 }}>
                <label>Date de signalement <span className="inc-req">*</span></label>
                <input
                  className={`inc-fi inc-fi-plain${errors.date_signalement ? ' inc-field-err' : ''}`}
                  type="date"
                  value={form.date_signalement}
                  onChange={(e) => set('date_signalement', e.target.value)}
                  required
                />
                {errors.date_signalement && <small style={{ color: '#b91c1c', fontSize: 11 }}>{errors.date_signalement}</small>}
              </div>

              {/* Description */}
              <div className="inc-fg">
                <label>Description <span className="inc-req">*</span></label>
                <textarea
                  className={`inc-textarea${errors.description ? ' inc-field-err' : ''}`}
                  value={form.description}
                  onChange={(e) => set('description', e.target.value.slice(0, MAX_DESC))}
                  rows={4}
                  placeholder="Décrivez le problème : lieu exact, symptômes, quand cela a commencé…"
                  required
                />
                <div className="inc-char-count">{descLen} / {MAX_DESC} caractères</div>
                {errors.description && <small style={{ color: '#b91c1c', fontSize: 11 }}>{errors.description}</small>}
              </div>
            </div>

          </div>

          {/* ── Footer ── */}
          <div className="inc-fc-ft">
            <div className="inc-req-note">
              Les champs marqués <span className="inc-req">*</span> sont obligatoires
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="inc-btn-cancel"
                type="button"
                onClick={onClose}
                disabled={loading}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <polyline points="15 18 9 12 15 6"/>
                </svg>
                Annuler
              </button>
              <button
                className="inc-btn-submit"
                type="submit"
                form="inc-form"
                disabled={loading}
              >
                {loading ? (
                  <div className="inc-spinner" aria-hidden="true" />
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <line x1="12" y1="5" x2="12" y2="19"/>
                    <line x1="5" y1="12" x2="19" y2="12"/>
                  </svg>
                )}
                {loading ? 'Enregistrement…' : isEdit ? 'Enregistrer' : 'Soumettre le signalement'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
