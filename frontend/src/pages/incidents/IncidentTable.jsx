/* ── helpers ── */
const AV_COLORS = [
  { bg: '#E6F1FB', color: '#185FA5' },
  { bg: '#EAF3DE', color: '#3B6D11' },
  { bg: '#FAEEDA', color: '#854F0B' },
  { bg: '#EEEDFE', color: '#534AB7' },
  { bg: '#FCEBEB', color: '#A32D2D' },
  { bg: '#F1EFE8', color: '#5F5E5A' },
];

function avatarColor(name = '') {
  const idx = [...(name || '')].reduce((s, c) => s + c.charCodeAt(0), 0) % AV_COLORS.length;
  return AV_COLORS[idx];
}

function initials(name = '') {
  const parts = (name || '').trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return (name || '??').slice(0, 2).toUpperCase();
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatRef(id) {
  return `INC-${String(id).padStart(4, '0')}`;
}

/* ── badge configs ── */
const CAT_CFG = {
  'Plomberie':    { cls: 'c-plo', icon: <path d="M12 22a8 8 0 0 1-8-8c0-4 4-10 8-14 4 4 8 10 8 14a8 8 0 0 1-8 8z"/> },
  'Électricité':  { cls: 'c-ele', icon: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/> },
  'Sécurité':     { cls: 'c-sec', icon: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/> },
  'Nettoyage':    { cls: 'c-net', icon: <><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></> },
  'Structure':    { cls: 'c-str', icon: <><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></> },
  'Ascenseur':    { cls: 'c-ele', icon: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/> },
};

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

/* ── sub-components ── */
function CatBadge({ cat }) {
  const cfg = CAT_CFG[cat] || { cls: 'c-div', icon: <circle cx="12" cy="12" r="10"/> };
  return (
    <span className={`cat-badge ${cfg.cls}`}>
      <svg className="cat-icon" viewBox="0 0 24 24" aria-hidden="true">{cfg.icon}</svg>
      {cat || 'Divers'}
    </span>
  );
}

function StatBadge({ statut }) {
  const cfg = STAT_CFG[statut] || STAT_CFG['signalé'];
  return (
    <span className={`stat-badge ${cfg.cls}`}>
      <span className={`s-dot ${cfg.dotCls}`} />
      {cfg.label}
    </span>
  );
}

function PrioBadge({ priorite }) {
  if (!priorite) return <span style={{ color: '#94a3b8', fontSize: 12 }}>—</span>;
  const cfg = PRIO_CFG[priorite] || PRIO_CFG['normale'];
  return (
    <span className={`prio-badge ${cfg.cls}`}>
      <span className={`p-dot ${cfg.dotCls}`} />
      {cfg.label}
    </span>
  );
}

/* ── skeleton row ── */
function SkeletonRow() {
  return (
    <tr>
      <td><span className="sk sk-xs" /></td>
      <td><span className="sk sk-sm" style={{ marginBottom: 4 }} /><span className="sk sk-xs" /></td>
      <td><span className="sk sk-lg" style={{ marginBottom: 4 }} /><span className="sk sk-sm" /></td>
      <td><span className="sk sk-bdg" /></td>
      <td>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="sk sk-av" />
          <span className="sk sk-sm" />
        </div>
      </td>
      <td><span className="sk sk-sm" /></td>
      <td><span className="sk sk-bdg" /></td>
      <td><span className="sk sk-bdg" /></td>
      <td>
        <div style={{ display: 'flex', gap: 4 }}>
          <span className="sk" style={{ width: 26, height: 26, borderRadius: 6 }} />
          <span className="sk" style={{ width: 26, height: 26, borderRadius: 6 }} />
        </div>
      </td>
    </tr>
  );
}

/* ── main component ── */
export default function IncidentTable({
  incidents, loading, page, pageSize, deletingId,
  canEdit, canManage, canDelete,
  onView, onEdit, onManage, onDelete,
}) {
  if (loading) {
    return (
      <table>
        <colgroup>
          <col className="c0"/><col className="c1"/><col className="c2"/>
          <col className="c3"/><col className="c4"/><col className="c5"/>
          <col className="c6"/><col className="c7"/><col className="c8"/>
        </colgroup>
        <thead>
          <tr>
            <th className="c0">#</th>
            <th>Référence</th><th>Incident</th><th>Catégorie</th>
            <th>Déclaré par</th><th>Prestataire</th><th>Priorité</th><th>Statut</th><th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 5 }, (_, i) => <SkeletonRow key={i} />)}
        </tbody>
      </table>
    );
  }

  if (incidents.length === 0) {
    return (
      <div className="inc-empty">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        <div className="inc-empty-msg">Aucun incident trouvé</div>
      </div>
    );
  }

  const offset = (page - 1) * pageSize;

  return (
    <table>
      <colgroup>
        <col className="c0"/><col className="c1"/><col className="c2"/>
        <col className="c3"/><col className="c4"/><col className="c5"/>
        <col className="c6"/><col className="c7"/><col className="c8"/>
      </colgroup>
      <thead>
        <tr>
          <th className="c0">#</th>
          <th>Référence</th>
          <th>Incident</th>
          <th>Catégorie</th>
          <th>Déclaré par</th>
          <th>Prestataire</th>
          <th>Priorité</th>
          <th>Statut</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {incidents.map((inc, idx) => {
          const reporter = inc.utilisateur?.name || '—';
          const av = avatarColor(reporter);
          const loc = buildLocation(inc);
          const isDeleting = deletingId === inc.id_incident;

          return (
            <tr key={inc.id_incident}>
              <td style={{ color: 'var(--color-text-tertiary)', fontSize: 11 }}>
                {String(offset + idx + 1).padStart(2, '0')}
              </td>
              <td>
                <span className="inc-id">{formatRef(inc.id_incident)}</span>
                <span className="inc-date">{formatDate(inc.date_signalement)}</span>
              </td>
              <td>
                <span className="inc-title">{inc.description}</span>
                {loc && <span className="inc-loc">{loc}</span>}
              </td>
              <td><CatBadge cat={inc.categorie} /></td>
              <td>
                <div className="reporter">
                  <div className="rep-av" style={{ background: av.bg, color: av.color }}>
                    {initials(reporter)}
                  </div>
                  <span className="rep-name">{reporter}</span>
                </div>
              </td>
              <td>
                {inc.prestataire
                  ? <span style={{ fontSize: 12, fontWeight: 500, color: '#334155' }}>{inc.prestataire.name}</span>
                  : <span style={{ fontSize: 11, color: '#94a3b8', background: '#f1f5f9', borderRadius: 4, padding: '2px 6px' }}>Non assigné</span>
                }
              </td>
              <td><PrioBadge priorite={inc.priorite} /></td>
              <td><StatBadge statut={inc.statut} /></td>
              <td>
                <div className="acts">
                  {/* View */}
                  <button
                    className="ab pri"
                    type="button"
                    title="Voir les détails"
                    onClick={() => onView(inc)}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                      <circle cx="12" cy="12" r="3"/>
                    </svg>
                  </button>

                  {/* Assignment workflow */}
                  {canManage && (
                    <button
                      className="ab"
                      type="button"
                      title="Traiter / affecter"
                      onClick={() => onManage(inc)}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9l-3.8 3.8z"/>
                      </svg>
                    </button>
                  )}

                  {/* Edit */}
                  {canEdit && (
                    <button
                      className="ab"
                      type="button"
                      title="Modifier"
                      onClick={() => onEdit(inc)}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                      </svg>
                    </button>
                  )}

                  {/* Delete */}
                  {canDelete && (
                    <button
                      className="ab del"
                      type="button"
                      title="Supprimer"
                      disabled={isDeleting}
                      onClick={() => onDelete(inc.id_incident)}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <polyline points="3 6 5 6 21 6"/>
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                        <path d="M10 11v6M14 11v6"/>
                      </svg>
                    </button>
                  )}
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function buildLocation(inc) {
  const parts = [];
  if (inc.lot?.immeuble?.nom) parts.push(inc.lot.immeuble.nom);
  if (inc.lot?.numero_lot != null) parts.push(`Lot ${inc.lot.numero_lot}`);
  return parts.join(' · ');
}
