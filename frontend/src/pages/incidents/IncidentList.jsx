import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { affecterIncident, createIncident, deleteIncident, getIncidents, updateIncident } from '../../services/incidentService';
import { getPrestataires } from '../../services/userService';
import { useAuth } from '../../context/AuthContext';
import FilterBar from './FilterBar';
import IncidentTable from './IncidentTable';
import IncidentModal from './IncidentModal';
import IncidentDetailsModal from './IncidentDetailsModal';
import './incidents.css';

const PAGE_SIZE = 10;

const CAT_COLORS = {
  'Plomberie':   '#185FA5', 'Électricité': '#EF9F27',
  'Sécurité':    '#E24B4A', 'Nettoyage':   '#3B6D11',
  'Structure':   '#534AB7', 'Ascenseur':   '#EF9F27',
  'Divers':      '#888780', 'Autre':       '#888780',
};
const CATS = ['Plomberie', 'Électricité', 'Sécurité', 'Nettoyage', 'Structure', 'Divers'];

export default function IncidentList() {
  const { isAdmin, isComptable, isPrestataire, isAdminOrSyndic } = useAuth();
  const canReview = isAdminOrSyndic || isComptable; // can validate/reject interventions
  const navigate = useNavigate();

  /* ── state ── */
  const [incidents,  setIncidents]  = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [saving,     setSaving]     = useState(false);
  const [error,      setError]      = useState('');
  const [search,     setSearch]     = useState('');
  const [statut,     setStatut]     = useState('');
  const [priorite,   setPriorite]   = useState('');
  const [categorie,  setCategorie]  = useState('');
  const [page,       setPage]       = useState(1);
  const [modalMode,  setModalMode]  = useState(null); // 'view' | 'create' | 'edit'
  const [selected,   setSelected]   = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [deletingId,   setDeletingId]   = useState(null);
  const [prestataires, setPrestataires] = useState([]);
  const [assigningId,  setAssigningId]  = useState(null);

  /* ── permissions ── */
  const canAccess  = true; // all roles including comptable; API scopes server-side
  const canCreate  = !isPrestataire && !isComptable;
  const canEdit    = isAdminOrSyndic;
  const canManage  = isAdminOrSyndic || isPrestataire || isComptable; // navigate to treatment page
  const canDelete  = isAdmin;

  /* ── data loading ── */
  const loadIncidents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const all = await fetchAllPages(getIncidents);
      setIncidents(all);
    } catch {
      setError('Impossible de charger les incidents.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!canAccess) return;
    loadIncidents();
  }, [canAccess, loadIncidents]);

  useEffect(() => {
    if (!isAdminOrSyndic) return;
    getPrestataires()
      .then((res) => setPrestataires(res.data.data?.data ?? res.data.data ?? []))
      .catch(() => {});
  }, [isAdminOrSyndic]);

  /* ── filtered + paged (always called — condition is inside) ── */
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return incidents.filter((i) => {
      if (statut    && i.statut    !== statut)   return false;
      if (priorite  && i.priorite  !== priorite) return false;
      if (categorie && i.categorie !== categorie) return false;
      if (q && !i.description?.toLowerCase().includes(q) &&
               !i.categorie?.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [incidents, search, statut, priorite, categorie]);

  useEffect(() => { setPage(1); }, [search, statut, priorite, categorie]);

  const paged = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  /* ── stats ── */
  const stats = useMemo(() => {
    const now = new Date();
    const mo = now.getMonth(), yr = now.getFullYear();
    return {
      open:     incidents.filter((i) => i.statut === 'signalé').length,
      inProg:   incidents.filter((i) => ['en_cours', 'en_attente_validation_admin', 'correction_demandee'].includes(i.statut)).length,
      resolved: incidents.filter((i) => {
        if (i.statut !== 'résolu') return false;
        const d = new Date(i.updated_at || i.date_signalement);
        return d.getMonth() === mo && d.getFullYear() === yr;
      }).length,
      urgent:   incidents.filter((i) => i.priorite === 'urgente').length,
    };
  }, [incidents]);

  /* ── chart data ── */
  const catData = useMemo(() => {
    const counts = {};
    incidents.forEach((i) => { const c = i.categorie || 'Divers'; counts[c] = (counts[c] || 0) + 1; });
    const max = Math.max(1, ...Object.values(counts));
    return CATS.map((key) => ({
      key,
      count: counts[key] || 0,
      pct:   Math.round(((counts[key] || 0) / max) * 100),
      color: CAT_COLORS[key] || '#888780',
    }));
  }, [incidents]);

  const prioData = useMemo(() => [
    { key: 'urgente', label: 'Urgente', dot: '#E24B4A' },
    { key: 'haute',   label: 'Haute',   dot: '#EF9F27' },
    { key: 'normale', label: 'Normale', dot: '#378ADD' },
    { key: 'basse',   label: 'Basse',   dot: '#888780' },
  ].map((p) => ({ ...p, count: incidents.filter((i) => i.priorite === p.key).length })), [incidents]);

  /* ── redirect (after ALL hooks) ── */
  // canAccess is always true; keep the guard as a no-op safety net
  if (!canAccess) return <Navigate to="/dashboard" replace />;

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  /* ── modal handlers ── */
  const openCreate = () => { setSelected(null); setFormErrors({}); setModalMode('create'); };
  const openView   = (inc) => {
    // Prestataire and comptable go straight to the treatment/validation page
    if (isPrestataire || isComptable) { navigate(`/incidents/${inc.id_incident}`); return; }
    setSelected(inc);
    setModalMode('view');
  };
  const openEdit   = (inc) => { setSelected(inc);  setFormErrors({}); setModalMode('edit'); };
  const openTreatment = (inc) => navigate(`/incidents/${inc.id_incident}`);
  const closeModal = () => setModalMode(null);

  const handleSubmit = async (form) => {
    setSaving(true);
    setFormErrors({});
    try {
      if (modalMode === 'create') {
        await createIncident(form);
      } else {
        await updateIncident(selected.id_incident, form);
      }
      setModalMode(null);
      await loadIncidents();
    } catch (err) {
      setFormErrors(mapErrors(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAssign = async (incidentId, prestataireId) => {
    setAssigningId(incidentId);
    try {
      await affecterIncident(incidentId, { prestataire_id: prestataireId });
      await loadIncidents();
      // Refresh the selected incident so the modal shows the updated prestataire
      setSelected((prev) => prev ? { ...prev, _refresh: Date.now() } : prev);
      closeModal();
    } catch (err) {
      setError(err.response?.data?.message || "Erreur lors de l'affectation.");
    } finally {
      setAssigningId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer cet incident définitivement ?')) return;
    setDeletingId(id);
    try {
      await deleteIncident(id);
      await loadIncidents();
    } catch {
      setError('Erreur lors de la suppression.');
    } finally {
      setDeletingId(null);
    }
  };

  /* ── render ── */
  return (
    <div className="incidents-page">
      <div className="mn">

        {/* ── Page header ── */}
        <div className="ph">
          <div>
            <div className="ph-ttl">Liste des incidents</div>
            <div className="ph-sub">Suivi des signalements et interventions techniques</div>
          </div>
          {canCreate && (
            <button className="btn-add" type="button" onClick={openCreate}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19"/>
                <line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
              Déclarer un incident
            </button>
          )}
        </div>

        {/* ── Error ── */}
        {error && <div className="inc-alert">{error}</div>}

        {/* ── Stats ── */}
        <div className="stats">
          <div className="sc">
            <div className="sc-top">
              <div className="sc-icon ic-re">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="12" y1="8" x2="12" y2="12"/>
                  <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
              </div>
              <span className="sc-badge bg-dn">{stats.urgent} urgent{stats.urgent !== 1 ? 's' : ''}</span>
            </div>
            <div className="sc-num">{loading ? '—' : stats.open}</div>
            <div className="sc-lbl">Incidents ouverts</div>
          </div>

          <div className="sc">
            <div className="sc-top">
              <div className="sc-icon ic-am">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="10"/>
                  <polyline points="12 6 12 12 16 14"/>
                </svg>
              </div>
              <span className="sc-badge bg-warn">Actifs</span>
            </div>
            <div className="sc-num">{loading ? '—' : stats.inProg}</div>
            <div className="sc-lbl">En cours de traitement</div>
          </div>

          <div className="sc">
            <div className="sc-top">
              <div className="sc-icon ic-gr">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </div>
              <span className="sc-badge bg-up">Ce mois</span>
            </div>
            <div className="sc-num">{loading ? '—' : stats.resolved}</div>
            <div className="sc-lbl">Résolus ce mois</div>
          </div>

          <div className="sc">
            <div className="sc-top">
              <div className="sc-icon ic-bl">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
                </svg>
              </div>
              <span className="sc-badge bg-neu">Total</span>
            </div>
            <div className="sc-num">{loading ? '—' : incidents.length}</div>
            <div className="sc-lbl">Incidents enregistrés</div>
          </div>
        </div>

        {/* ── Mid: charts ── */}
        <div className="mid">
          <div className="card">
            <div className="card-hd"><span className="card-ttl">Incidents par catégorie</span></div>
            <div className="cat-list">
              {catData.map(({ key, count, pct, color }) => (
                <div key={key} className="cat-row">
                  <span className="cat-lbl">{key}</span>
                  <div className="cat-bar-track">
                    <div className="cat-bar-fill" style={{ width: `${pct}%`, background: color }} />
                  </div>
                  <span className="cat-count">{count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-hd"><span className="card-ttl">Par priorité</span></div>
            <div className="prio-list">
              {prioData.map(({ key, label, dot, count }) => (
                <div key={key} className="prio-row">
                  <div className="prio-left">
                    <div className="prio-dot" style={{ background: dot }} />
                    <span className="prio-lbl">{label}</span>
                  </div>
                  <span className="prio-count">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Table card ── */}
        <div className="tcard">
          <FilterBar
            search={search}
            statut={statut}
            priorite={priorite}
            categorie={categorie}
            total={filtered.length}
            onSearchChange={setSearch}
            onStatutChange={setStatut}
            onPrioriteChange={setPriorite}
            onCategorieChange={setCategorie}
          />

          <IncidentTable
            incidents={paged}
            loading={loading}
            page={page}
            pageSize={PAGE_SIZE}
            deletingId={deletingId}
            canEdit={canEdit}
            canManage={canManage}
            canDelete={canDelete}
            onView={openView}
            onEdit={openEdit}
            onManage={openTreatment}
            onDelete={handleDelete}
          />

          {/* Pagination */}
          <div className="pg-row">
            <div className="pg-info">
              {filtered.length === 0
                ? 'Aucun incident'
                : `Affichage ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, filtered.length)} sur ${filtered.length} incidents`}
            </div>
            <div className="pg-btns">
              <button
                className="pb"
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
              </button>
              {buildPages(page, totalPages).map((p) => (
                <button
                  key={p}
                  className={`pb${p === page ? ' on' : ''}`}
                  type="button"
                  onClick={() => setPage(p)}
                >
                  {p}
                </button>
              ))}
              <button
                className="pb"
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* ── Modals ── */}
      <IncidentDetailsModal
        open={modalMode === 'view'}
        incident={selected}
        canEdit={canEdit}
        prestataires={prestataires}
        assigning={assigningId === selected?.id_incident}
        onClose={closeModal}
        onEdit={() => setModalMode('edit')}
        onAssign={handleAssign}
      />

      <IncidentModal
        open={modalMode === 'create' || modalMode === 'edit'}
        incident={modalMode === 'edit' ? selected : null}
        isAdminOrSyndic={isAdminOrSyndic}
        loading={saving}
        errors={formErrors}
        onClose={closeModal}
        onSubmit={handleSubmit}
      />
    </div>
  );
}

/* ── helpers ── */
async function fetchAllPages(fetcher) {
  const first   = await fetcher(1, 100);
  const payload = first.data.data;
  const items   = payload?.data ?? [];
  const last    = payload?.last_page ?? 1;
  if (last <= 1) return items;
  const rest = await Promise.all(
    Array.from({ length: last - 1 }, (_, i) => fetcher(i + 2, 100))
  );
  return items.concat(rest.flatMap((r) => r.data.data?.data ?? []));
}

function buildPages(current, total) {
  const pages = new Set([1, current - 1, current, current + 1, total]);
  return [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
}

function mapErrors(err) {
  const apiErrors = err.response?.data?.errors;
  if (apiErrors) {
    const mapped = {};
    Object.entries(apiErrors).forEach(([k, msgs]) => {
      mapped[k] = Array.isArray(msgs) ? msgs[0] : msgs;
    });
    return mapped;
  }
  return { general: err.response?.data?.message || 'Une erreur est survenue.' };
}
