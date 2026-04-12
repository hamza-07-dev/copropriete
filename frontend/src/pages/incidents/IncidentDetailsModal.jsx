import { useState } from 'react';

/* ── helpers shared ── */
const STAT_CFG = {
  'signalé':  { cls: 's-sig', dotCls: 'sd-a', label: 'Signalé'  },
  'en_cours': { cls: 's-enc', dotCls: 'sd-b', label: 'En cours' },
  'en_attente_validation_admin': { cls: 's-enc', dotCls: 'sd-b', label: 'Validation admin' },
  'correction_demandee': { cls: 's-sig', dotCls: 'sd-a', label: 'Correction demandée' },
  'résolu':   { cls: 's-res', dotCls: 'sd-g', label: 'Résolu'   },
};

const PRIO_CFG = {
  'urgente': { cls: 'p-urg', dotCls: 'pd-r', label: 'Urgente' },
  'haute':   { cls: 'p-hau', dotCls: 'pd-a', label: 'Haute'   },
  'normale': { cls: 'p-nor', dotCls: 'pd-b', label: 'Normale' },
  'basse':   { cls: 'p-bas', dotCls: 'pd-g', label: 'Basse'   },
};

const CAT_CFG = {
  'Plomberie':   { cls: 'c-plo' }, 'Électricité': { cls: 'c-ele' },
  'Sécurité':    { cls: 'c-sec' }, 'Nettoyage':   { cls: 'c-net' },
  'Structure':   { cls: 'c-str' }, 'Ascenseur':   { cls: 'c-ele' },
};

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
}

function formatRef(id) {
  return `INC-${String(id).padStart(4, '0')}`;
}

export default function IncidentDetailsModal({ open, incident, canEdit, prestataires = [], assigning, onClose, onEdit, onAssign }) {
  const [selectedPrestataireId, setSelectedPrestataireId] = useState('');

  if (!open || !incident) return null;

  const canAssign = canEdit && !incident.prestataire && incident.statut !== 'résolu' && prestataires.length > 0;

  const statCfg  = STAT_CFG[incident.statut] || STAT_CFG['signalé'];
  const prioCfg  = incident.priorite ? PRIO_CFG[incident.priorite] : null;
  const catCfg   = CAT_CFG[incident.categorie] || { cls: 'c-div' };
  const location = buildLocation(incident);

  return (
    <div className="inc-overlay" role="presentation" onClick={onClose}>
      <div
        className="inc-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Détails de l'incident"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="inc-modal-hd">
          <div>
            <h2>{formatRef(incident.id_incident)} — Détails</h2>
            <p>Signalé le {formatDate(incident.date_signalement)}</p>
          </div>
          <button className="inc-modal-close" type="button" onClick={onClose} aria-label="Fermer">×</button>
        </div>

        {/* Body */}
        <div className="inc-modal-body">
          {/* Badges row */}
          <div className="inc-detail-badges">
            <span className={`stat-badge ${statCfg.cls}`}>
              <span className={`s-dot ${statCfg.dotCls}`} />
              {statCfg.label}
            </span>
            {prioCfg && (
              <span className={`prio-badge ${prioCfg.cls}`}>
                <span className={`p-dot ${prioCfg.dotCls}`} />
                {prioCfg.label}
              </span>
            )}
            {incident.categorie && (
              <span className={`cat-badge ${catCfg.cls}`}>
                {incident.categorie}
              </span>
            )}
          </div>

          {/* Details */}
          <div>
            <div className="inc-detail-row">
              <span className="inc-detail-label">Description</span>
              <span className="inc-detail-value" style={{ whiteSpace: 'pre-wrap' }}>
                {incident.description || '—'}
              </span>
            </div>

            {location && (
              <div className="inc-detail-row">
                <span className="inc-detail-label">Localisation</span>
                <span className="inc-detail-value">{location}</span>
              </div>
            )}

            <div className="inc-detail-row">
              <span className="inc-detail-label">Déclaré par</span>
              <span className="inc-detail-value">{incident.utilisateur?.name || '—'}</span>
            </div>

            {incident.prestataire ? (
              <div className="inc-detail-row">
                <span className="inc-detail-label">Prestataire</span>
                <span className="inc-detail-value">{incident.prestataire.name}</span>
              </div>
            ) : canAssign && (
              <div className="inc-detail-row">
                <span className="inc-detail-label">Affecter à</span>
                <div className="inc-detail-value" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <select
                    value={selectedPrestataireId}
                    onChange={(e) => setSelectedPrestataireId(e.target.value)}
                    style={{ flex: 1, minWidth: 160, padding: '5px 8px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: 13 }}
                  >
                    <option value="">— Choisir un prestataire —</option>
                    {prestataires.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                  <button
                    className="inc-btn inc-btn-primary"
                    type="button"
                    disabled={!selectedPrestataireId || assigning}
                    onClick={() => onAssign(incident.id_incident, parseInt(selectedPrestataireId, 10))}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    {assigning ? 'Affectation…' : 'Affecter'}
                  </button>
                </div>
              </div>
            )}

            {incident.interventions?.length > 0 && (
              <div className="inc-detail-row">
                <span className="inc-detail-label">Interventions</span>
                <div className="inc-detail-value">
                  {incident.interventions.map((intv, i) => (
                    <div key={i} style={{ marginBottom: i < incident.interventions.length - 1 ? 8 : 0 }}>
                      <div style={{ fontSize: 12, color: '#64748b', marginBottom: 2 }}>
                        {formatDate(intv.date_intervention || intv.created_at)}
                        {intv.utilisateur?.name && ` — ${intv.utilisateur.name}`}
                      </div>
                      <div style={{ fontSize: 13 }}>{intv.description || intv.rapport || '—'}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="inc-detail-ft">
          <button className="inc-btn inc-btn-secondary" type="button" onClick={onClose}>
            Fermer
          </button>
          {canEdit && (
            <button className="inc-btn inc-btn-primary" type="button" onClick={onEdit}>
              Modifier
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function buildLocation(inc) {
  const parts = [];
  if (inc.lot?.immeuble?.nom) parts.push(inc.lot.immeuble.nom);
  if (inc.lot?.numero_lot != null) parts.push(`Lot ${inc.lot.numero_lot}`);
  return parts.join(' · ');
}
