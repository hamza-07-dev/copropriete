import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getLots } from '../../services/lotService';
import {
  createImmeuble,
  deleteImmeuble,
  getImmeubles,
  updateImmeuble,
} from '../../services/immeubleService';
import { getUsers } from '../../services/userService';
import ImmeubleCard, { getStatus } from './ImmeubleCard';
import ImmeubleModal from './ImmeubleModal';
import SearchBar from './SearchBar';
import './immeubles.css';

export default function ImmeubleList() {
  const { isAdmin, isSyndic } = useAuth();

  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [modal, setModal] = useState({ open: false, mode: 'add', item: null });
  const [formErrors, setFormErrors] = useState({});
  const [syndics, setSyndics] = useState([]);
  const [stats, setStats] = useState({
    totalImmeubles: 0,
    totalLots: 0,
    totalTravaux: 0,
  });

  const loadPage = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [{ data: immeublesResponse }, { data: lotsResponse }] = await Promise.all([
        getImmeubles(page),
        getLots(1),
      ]);

      const payload = immeublesResponse.data;
      const currentItems = payload?.data ?? [];

      setItems(currentItems);
      setMeta(payload);
      setStats((prev) => ({
        ...prev,
        totalImmeubles: payload?.total ?? currentItems.length,
        totalLots: lotsResponse.data?.total ?? 0,
      }));

      const totalPages = payload?.last_page ?? 1;
      const pagesToFetch = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
        (pageNumber) => pageNumber !== page
      );

      const otherPages = await Promise.all(pagesToFetch.map((pageNumber) => getImmeubles(pageNumber)));
      const summaryItems = currentItems.concat(
        otherPages.flatMap((response) => response.data.data?.data ?? [])
      );

      setStats((prev) => ({
        ...prev,
        totalImmeubles: payload?.total ?? summaryItems.length,
        totalTravaux: summaryItems.filter((immeuble) => getStatus(immeuble).key === 'travaux').length,
      }));
    } catch {
      setError('Impossible de charger les immeubles.');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadPage();
  }, [loadPage]);

  useEffect(() => {
    if (!isAdmin) return;

    let cancelled = false;

    getUsers(1)
      .then(({ data }) => {
        if (cancelled) return;
        const users = data.data?.data ?? [];
        setSyndics(users.filter((entry) => entry.role === 'syndic'));
      })
      .catch(() => {
        if (!cancelled) setSyndics([]);
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  const visibleItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items.filter((immeuble) => {
      const status = getStatus(immeuble).key;
      const matchesSearch =
        !query ||
        immeuble.nom?.toLowerCase().includes(query) ||
        immeuble.adresse?.toLowerCase().includes(query);
      const matchesStatus = !statusFilter || status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [items, search, statusFilter]);

  const pageButtons = useMemo(() => {
    if (!meta?.last_page) return [];

    const pages = new Set([1, meta.current_page, meta.last_page, meta.current_page - 1, meta.current_page + 1]);
    return Array.from(pages)
      .filter((value) => value >= 1 && value <= meta.last_page)
      .sort((a, b) => a - b);
  }, [meta]);

  if (!isAdmin && !isSyndic) {
    return <Navigate to="/dashboard" replace />;
  }

  const openModal = (mode, item = null) => {
    setFormErrors({});
    setModal({ open: true, mode, item });
  };

  const closeModal = () => {
    if (saving || deleting) return;
    setModal({ open: false, mode: 'add', item: null });
    setFormErrors({});
  };

  const handleSave = async (form) => {
    setSaving(true);
    setFormErrors({});

    const payload = {
      nom: form.nom,
      adresse: form.adresse,
      nombre_etages: Number(form.nombre_etages),
      equipements_communs: form.equipements_communs,
    };

    if (isAdmin) {
      payload.id_syndic = form.id_syndic ? Number(form.id_syndic) : null;
    }

    try {
      if (modal.mode === 'edit' && modal.item) {
        await updateImmeuble(modal.item.id_immeuble, payload);
      } else {
        await createImmeuble(payload);
      }

      setModal({ open: false, mode: 'add', item: null });
      setFormErrors({});
      loadPage();
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      if (apiErrors) {
        const mapped = {};
        Object.entries(apiErrors).forEach(([field, messages]) => {
          mapped[field] = Array.isArray(messages) ? messages[0] : messages;
        });
        setFormErrors(mapped);
      } else {
        setFormErrors({ general: err.response?.data?.message || 'Une erreur est survenue.' });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!modal.item) return;

    setDeleting(true);

    try {
      await deleteImmeuble(modal.item.id_immeuble);
      setModal({ open: false, mode: 'add', item: null });
      setFormErrors({});
      if (visibleItems.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        loadPage();
      }
    } catch {
      setFormErrors({ general: 'Erreur lors de la suppression.' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="imm-page">
      <div className="mn">
        <div className="ph">
          <div>
            <div className="ph-ttl">Immeubles</div>
            <div className="ph-sub">Liste de tous les immeubles et résidences gérés</div>
          </div>

          {isAdmin ? (
            <button className="btn-add" type="button" onClick={() => openModal('add')}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Ajouter un immeuble
            </button>
          ) : null}
        </div>

        <div className="stat-row">
          <div className="ms">
            <div className="ms-icon i-bl">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            </div>
            <div>
              <div className="ms-num">{loading ? '...' : stats.totalImmeubles}</div>
              <div className="ms-lbl">Total immeubles</div>
            </div>
          </div>

          <div className="ms">
            <div className="ms-icon i-gr">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <div>
              <div className="ms-num">{loading ? '...' : stats.totalLots}</div>
              <div className="ms-lbl">Lots au total</div>
            </div>
          </div>

          <div className="ms">
            <div className="ms-icon i-am">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
              </svg>
            </div>
            <div>
              <div className="ms-num">{loading ? '...' : stats.totalTravaux}</div>
              <div className="ms-lbl">En travaux</div>
            </div>
          </div>
        </div>

        {error ? <div className="imm-error">{error}</div> : null}

        <div className="tcard">
          <SearchBar
            search={search}
            status={statusFilter}
            onSearchChange={setSearch}
            onStatusChange={setStatusFilter}
            totalLabel={`${visibleItems.length} résultat${visibleItems.length > 1 ? 's' : ''}`}
          />

          <table>
            <thead>
              <tr>
                <th className="c0">#</th>
                <th className="c1 s">Nom de l'immeuble</th>
                <th className="c2">Adresse</th>
                <th className="c3 s">Nb. étages</th>
                <th className="c4">Statut</th>
                <th className="c5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, index) => (
                  <tr key={index}>
                    <td className="row-index">0{index + 1}</td>
                    <td>
                      <div className="bc">
                        <div className="bi skeleton-box" />
                        <div>
                          <div className="sk-line sk-line--medium" />
                          <div className="sk-line sk-line--small" />
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="sk-line sk-line--large" />
                      <div className="sk-line sk-line--small" />
                    </td>
                    <td className="floors-cell">
                      <div className="sk-line sk-line--tiny" />
                    </td>
                    <td>
                      <div className="sk-pill" />
                    </td>
                    <td>
                      <div className="acts">
                        <div className="ab skeleton-btn" />
                        <div className="ab skeleton-btn" />
                        <div className="ab skeleton-btn" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : visibleItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="imm-empty">
                    Aucun immeuble trouvé
                  </td>
                </tr>
              ) : (
                visibleItems.map((immeuble, index) => (
                  <ImmeubleCard
                    key={immeuble.id_immeuble}
                    immeuble={immeuble}
                    index={(meta?.from ?? 1) - 1 + index}
                    canEdit={isAdmin || isSyndic}
                    canDelete={isAdmin}
                    onView={(item) => openModal('view', item)}
                    onEdit={(item) => openModal('edit', item)}
                    onDelete={(item) => openModal('delete', item)}
                    deleting={deleting}
                  />
                ))
              )}
            </tbody>
          </table>

          {meta ? (
            <div className="pg-row">
              <div className="pg-info">
                {`Affichage ${meta.from ?? 0}–${meta.to ?? 0} sur ${meta.total ?? 0} résultats`}
              </div>

              <div className="pg-btns">
                <button className="pb" type="button" disabled={meta.current_page <= 1} onClick={() => setPage((current) => current - 1)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <polyline points="15 18 9 12 15 6" />
                  </svg>
                </button>

                {pageButtons.map((pageNumber) => (
                  <button
                    key={pageNumber}
                    className={`pb ${pageNumber === meta.current_page ? 'on' : ''}`}
                    type="button"
                    onClick={() => setPage(pageNumber)}
                  >
                    {pageNumber}
                  </button>
                ))}

                <button className="pb" type="button" disabled={meta.current_page >= meta.last_page} onClick={() => setPage((current) => current + 1)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <ImmeubleModal
        open={modal.open}
        mode={modal.mode}
        immeuble={modal.item}
        syndics={syndics}
        canAssignSyndic={isAdmin}
        loading={saving || deleting}
        errors={formErrors}
        onClose={closeModal}
        onSubmit={handleSave}
        onConfirmDelete={handleDelete}
      />
    </div>
  );
}
