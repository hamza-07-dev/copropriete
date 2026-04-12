const CATEGORIES = ['Plomberie', 'Électricité', 'Sécurité', 'Ascenseur', 'Nettoyage', 'Structure', 'Divers', 'Autre'];
const PRIORITIES  = [
  { value: 'urgente', label: 'Urgente' },
  { value: 'haute',   label: 'Haute'   },
  { value: 'normale', label: 'Normale' },
  { value: 'basse',   label: 'Basse'   },
];

export default function FilterBar({
  search, statut, priorite, categorie, total,
  onSearchChange, onStatutChange, onPrioriteChange, onCategorieChange,
}) {
  const statuts = [
    { value: '',         label: 'Tous'     },
    { value: 'signalé',  label: 'Signalé'  },
    { value: 'en_cours', label: 'En cours' },
    { value: 'en_attente_validation_admin', label: 'Validation admin' },
    { value: 'correction_demandee', label: 'Correction demandée' },
    { value: 'résolu',   label: 'Résolu'   },
  ];

  return (
    <div className="toolbar">
      {/* Search */}
      <div className="srch">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Rechercher un incident…"
          aria-label="Rechercher"
        />
      </div>

      {/* Statut segment */}
      <div className="seg">
        {statuts.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className={`seg-btn${statut === value ? ' on' : ''}`}
            onClick={() => onStatutChange(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Catégorie */}
      <div className="flt">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
        </svg>
        <select
          value={categorie}
          onChange={(e) => onCategorieChange(e.target.value)}
          aria-label="Filtrer par catégorie"
        >
          <option value="">Catégorie</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {/* Priorité */}
      <div className="flt">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        <select
          value={priorite}
          onChange={(e) => onPrioriteChange(e.target.value)}
          aria-label="Filtrer par priorité"
        >
          <option value="">Priorité</option>
          {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
      </div>

      <div className="tc">{total} incident{total !== 1 ? 's' : ''}</div>
    </div>
  );
}
