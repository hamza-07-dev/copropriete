import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { createLocation } from '../../services/locationService';
import { createLot, deleteLot, getLots, updateLot } from '../../services/lotService';
import AssignModal from './AssignModal';
import FiltersBar from './FiltersBar';
import LotModal from './LotModal';
import LotTable from './LotTable';
import './lots.css';

export default function LotList() {
  const { isAdmin, isSyndic } = useAuth();

  const [lots, setLots] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [immeubleFilter, setImmeubleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');
  const [modal, setModal] = useState({ open: false, mode: 'add', lot: null });
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignLot, setAssignLot] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [assignErrors, setAssignErrors] = useState({});
  const [immeubles, setImmeubles] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [loadingTenants, setLoadingTenants] = useState(false);
  const [stats, setStats] = useState({
    total: 0,
    appartements: 0,
    parkings: 0,
    commerces: 0,
  });

  const loadLots = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const { data } = await getLots(page);
      const payload = data.data;
      const currentLots = payload?.data ?? [];

      setLots(currentLots);
      setMeta(payload);

      const totalPages = payload?.last_page ?? 1;
      const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1).filter((value) => value !== page);
      const otherPages = await Promise.all(pageNumbers.map((pageNumber) => getLots(pageNumber)));
      const summaryLots = currentLots.concat(otherPages.flatMap((response) => response.data.data?.data ?? []));

      setStats({
        total: payload?.total ?? summaryLots.length,
        appartements: summaryLots.filter((lot) => normalizeType(lot.type) === 'appartement').length,
        parkings: summaryLots.filter((lot) => normalizeType(lot.type) === 'parking').length,
        commerces: summaryLots.filter((lot) => normalizeType(lot.type) === 'commerce').length,
      });
    } catch {
      setError('Impossible de charger les lots.');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadLots();
  }, [loadLots]);

  useEffect(() => {
    let cancelled = false;

    api.get('/immeubles?per_page=100')
      .then((immeublesResponse) => {
        if (cancelled) return;

        setImmeubles(immeublesResponse.data.data?.data ?? []);
      })
      .catch(() => {
        if (cancelled) return;
        setImmeubles([]);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const visibleLots = useMemo(() => {
    const query = search.trim().toLowerCase();

    return lots.filter((lot) => {
      const activeTenant = (lot.locataires || []).find((locataire) => !locataire.pivot?.date_sortie);
      const occupantName = lot.proprietaire?.name || `${activeTenant?.prenom || ''} ${activeTenant?.nom || ''}`.trim();
      const occupied = Boolean(lot.proprietaire || activeTenant);

      const matchesSearch =
        !query ||
        String(lot.numero_lot || '').toLowerCase().includes(query) ||
        lot.immeuble?.nom?.toLowerCase().includes(query) ||
        occupantName.toLowerCase().includes(query);
      const matchesType = !typeFilter || lot.type === typeFilter;
      const matchesImmeuble = !immeubleFilter || String(lot.id_immeuble) === immeubleFilter;
      const matchesStatus =
        !statusFilter ||
        (statusFilter === 'occupe' ? occupied : !occupied);

      return matchesSearch && matchesType && matchesImmeuble && matchesStatus;
    });
  }, [lots, search, typeFilter, immeubleFilter, statusFilter]);

  if (!isAdmin && !isSyndic) {
    return <Navigate to="/dashboard" replace />;
  }

  const openModal = (mode, lot = null) => {
    setFormErrors({});
    setModal({ open: true, mode, lot });
  };

  const closeModal = () => {
    if (saving) return;
    setModal({ open: false, mode: 'add', lot: null });
    setFormErrors({});
  };

  const openAssign = (lot) => {
    setAssignErrors({});
    setAssignLot(lot);
    setAssignOpen(true);
    setLoadingTenants(true);

    api.get('/locataires?per_page=100')
      .then(({ data }) => {
        const tenantOptions = (data.data?.data ?? []).map((entry) => {
          const name = `${entry.prenom || ''} ${entry.nom || ''}`.trim() || entry.email;
          return {
            id: String(entry.id_locataire),
            name,
            email: entry.email,
            initials: name
              .split(/\s+/)
              .map((part) => part[0])
              .join('')
              .slice(0, 2)
              .toUpperCase(),
          };
        });
        setTenants(tenantOptions);
      })
      .catch(() => {
        setTenants([]);
        setAssignErrors({ general: 'Impossible de charger les locataires.' });
      })
      .finally(() => {
        setLoadingTenants(false);
      });
  };

  const closeAssign = () => {
    if (saving) return;
    setAssignOpen(false);
    setAssignLot(null);
    setTenants([]);
    setAssignErrors({});
  };

  const handleSave = async (form) => {
    setSaving(true);
    setFormErrors({});

    const payload = {
      numero_lot: form.numero_lot,
      type: form.type,
      surface: Number(form.surface),
      quote_part: 0,
      id_immeuble: Number(form.id_immeuble),
      id_proprietaire: modal.lot?.id_proprietaire ?? null,
    };

    try {
      if (modal.mode === 'edit' && modal.lot) {
        await updateLot(modal.lot.id_lot, payload);
      } else {
        await createLot(payload);
      }
      setModal({ open: false, mode: 'add', lot: null });
      setFormErrors({});
      loadLots();
    } catch (err) {
      setFormErrors(mapErrors(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAssign = async (form) => {
    if (!assignLot) return;

    setSaving(true);
    setAssignErrors({});

    try {
      await createLocation({
        id_lot: assignLot.id_lot,
        id_locataire: Number(form.id_locataire),
        date_entree: form.date_entree || new Date().toISOString().slice(0, 10),
        date_sortie: form.date_sortie || null,
      });

      setAssignOpen(false);
      setAssignLot(null);
      setTenants([]);
      setAssignErrors({});
      loadLots();
      window.alert('Locataire affecté avec succès.');
    } catch (err) {
      const mapped = mapErrors(err);
      setAssignErrors({
        general: mapped.general,
        id_locataire: mapped.id_locataire || mapped.general,
        date_entree: mapped.date_entree,
        date_sortie: mapped.date_sortie,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (lot) => {
    if (!lot) return;
    setDeletingId(lot.id_lot);
    try {
      await deleteLot(lot.id_lot);
      setModal({ open: false, mode: 'add', lot: null });
      setFormErrors({});
      if (visibleLots.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        loadLots();
      }
    } catch {
      setError('Erreur lors de la suppression du lot.');
    } finally {
      setDeletingId(null);
    }
  };
  const handleEdit = (lot) => openModal('edit', lot);
  const handleDeleteRequest = (lot) => openModal('delete', lot);

  return (
    <div className="lot-page">
      <div className="mn">
        <div className="ph">
          <div>
            <div className="ph-ttl">Lots</div>
            <div className="ph-sub">Gestion des appartements, commerces et parkings</div>
          </div>
          <button className="btn-add" type="button" onClick={() => openModal('add')}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Ajouter un lot
          </button>
        </div>

        <div className="stat-row">
          <StatCard icon="lot" tone="i-bl" value={loading ? '...' : stats.total} label="Total des lots" />
          <StatCard icon="building" tone="i-gr" value={loading ? '...' : stats.appartements} label="Appartements" />
          <StatCard icon="parking" tone="i-pu" value={loading ? '...' : stats.parkings} label="Parkings" />
          <StatCard icon="commerce" tone="i-am" value={loading ? '...' : stats.commerces} label="Commerces" />
        </div>

        {error ? <div className="lot-error">{error}</div> : null}

        <div className="tcard">
          <FiltersBar
            search={search}
            type={typeFilter}
            immeubleId={immeubleFilter}
            status={statusFilter}
            totalLabel={`${visibleLots.length} lots`}
            immeubles={immeubles}
            onSearchChange={setSearch}
            onTypeChange={setTypeFilter}
            onImmeubleChange={setImmeubleFilter}
            onStatusChange={setStatusFilter}
          />

          <LotTable
            lots={visibleLots}
            meta={meta}
            loading={loading}
            canEdit
            canDelete={isAdmin}
            canAssign
            deletingId={deletingId}
            onEdit={handleEdit}
            onDelete={handleDeleteRequest}
            onAssign={openAssign}
            onPageChange={setPage}
          />
        </div>
      </div>

      <LotModal
        open={modal.open}
        mode={modal.mode}
        lot={modal.lot}
        immeubles={immeubles}
        loading={saving || deletingId === modal.lot?.id_lot}
        errors={formErrors}
        onClose={closeModal}
        onSubmit={handleSave}
        onConfirmDelete={() => handleDelete(modal.lot)}
      />

      <AssignModal
        open={assignOpen}
        lot={assignLot}
        locataires={tenants}
        loading={saving}
        loadingLocataires={loadingTenants}
        errors={assignErrors}
        onClose={closeAssign}
        onSubmit={handleAssign}
      />
    </div>
  );
}

function StatCard({ icon, tone, value, label }) {
  const icons = {
    lot: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      </svg>
    ),
    building: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    ),
    parking: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="1" y="3" width="15" height="13" rx="2" />
        <path d="M16 8h4l3 3v5h-7V8z" />
        <circle cx="5.5" cy="18.5" r="2.5" />
        <circle cx="18.5" cy="18.5" r="2.5" />
      </svg>
    ),
    commerce: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
        <line x1="3" y1="6" x2="21" y2="6" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </svg>
    ),
  };

  return (
    <div className="ms">
      <div className={`ms-icon ${tone}`}>{icons[icon]}</div>
      <div>
        <div className="ms-num">{value}</div>
        <div className="ms-lbl">{label}</div>
      </div>
    </div>
  );
}

function mapErrors(err) {
  const apiErrors = err.response?.data?.errors;
  if (apiErrors) {
    const mapped = {};
    Object.entries(apiErrors).forEach(([field, messages]) => {
      mapped[field] = Array.isArray(messages) ? messages[0] : messages;
    });
    return mapped;
  }

  return { general: err.response?.data?.message || 'Une erreur est survenue.' };
}

function normalizeType(type) {
  return String(type || '').trim().toLowerCase();
}
