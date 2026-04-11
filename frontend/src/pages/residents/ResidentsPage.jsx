import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import DeleteResidentModal from './DeleteResidentModal';
import ResidentFilters from './ResidentFilters';
import ResidentModal from './ResidentModal';
import ResidentsTable from './ResidentsTable';
import {
  assignResident,
  getAllImmeubles,
  getAllLots,
  getResidents,
  unlinkResident,
} from '../../services/residentService';
import {
  buildAssignmentPayload,
  buildStats,
  filterResidents,
  normalizeResidents,
} from './residentHelpers';
import './residents.css';

const INITIAL_FILTERS = {
  search: '',
  type: 'all',
  immeuble: 'all',
  status: 'all',
};

const INITIAL_FORM = {
  userId: '',
  type: '',
  typeLabel: '',
  email: '',
  immeubleId: '',
  lotId: '',
  dateEntree: '',
};

export default function ResidentsPage() {
  const { user } = useAuth();
  const canAccess = user?.role === 'admin' || user?.role === 'syndic';
  const canManage = canAccess;

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [immeubles, setImmeubles] = useState([]);
  const [lots, setLots] = useState([]);
  const [residentsRaw, setResidentsRaw] = useState([]);
  const [modalMode, setModalMode] = useState('create');
  const [editingResident, setEditingResident] = useState(null);
  const [unlinkingResident, setUnlinkingResident] = useState(null);
  const [isResidentModalOpen, setResidentModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [residentResponse, buildingList, lotList] = await Promise.all([
        getResidents(),
        getAllImmeubles(),
        getAllLots(),
      ]);

      setResidentsRaw(residentResponse.data.data || []);
      setImmeubles(buildingList);
      setLots(lotList);
    } catch {
      setError('Impossible de charger les residents.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canAccess) {
      loadData();
    }
  }, [canAccess, loadData]);

  const residents = useMemo(() => normalizeResidents(residentsRaw), [residentsRaw]);
  const filteredResidents = useMemo(() => filterResidents(residents, filters), [filters, residents]);
  const stats = useMemo(() => buildStats(residents), [residents]);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!canAccess) {
    return <Navigate to="/dashboard" replace />;
  }

  const syncFormWithResident = (resident) => {
    setForm({
      userId: resident?.id ? String(resident.id) : '',
      type: resident?.type || '',
      typeLabel: resident?.typeLabel || '',
      email: resident?.email || '',
      immeubleId: resident?.immeubleId ? String(resident.immeubleId) : '',
      lotId: resident?.lotId ? String(resident.lotId) : '',
      dateEntree: resident?.dateEntree || '',
    });
  };

  const handleFilterChange = (field, value) => {
    setFilters((current) => ({ ...current, [field]: value }));
  };

  const handleChangeForm = (field, value) => {
    setForm((current) => {
      const next = { ...current, [field]: value };

      if (field === 'userId') {
        const selectedResident = residents.find((resident) => String(resident.id) === String(value));
        next.type = selectedResident?.type || '';
        next.typeLabel = selectedResident?.typeLabel || '';
        next.email = selectedResident?.email || '';
        next.immeubleId = selectedResident?.immeubleId ? String(selectedResident.immeubleId) : '';
        next.lotId = selectedResident?.lotId ? String(selectedResident.lotId) : '';
        next.dateEntree = selectedResident?.dateEntree || '';
      }

      if (field === 'immeubleId') {
        next.lotId = '';
      }

      return next;
    });
  };

  const handleOpenCreate = () => {
    setModalMode('create');
    setEditingResident(null);
    setForm(INITIAL_FORM);
    setError('');
    setResidentModalOpen(true);
  };

  const handleOpenEdit = (resident) => {
    setModalMode('edit');
    setEditingResident(resident);
    syncFormWithResident(resident);
    setError('');
    setResidentModalOpen(true);
  };

  const handleSubmitResident = async () => {
    if (!form.userId || !form.lotId) {
      setError('Le compte resident et le lot sont obligatoires.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      await assignResident(form.userId, buildAssignmentPayload({
        ...form,
        type: editingResident?.type || form.type,
      }));

      setResidentModalOpen(false);
      setEditingResident(null);
      setForm(INITIAL_FORM);
      setSuccess('Affectation enregistree avec succes.');
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible d enregistrer cette affectation.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmUnlink = async () => {
    if (!unlinkingResident) return;

    setUnlinking(true);
    setError('');

    try {
      await unlinkResident(unlinkingResident.id);
      setUnlinkingResident(null);
      setSuccess('Affectation retiree avec succes.');
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de retirer cette affectation.');
    } finally {
      setUnlinking(false);
    }
  };

  return (
    <div className="rp-page">
      <div className="rp-mn">
        <div className="rp-ph">
          <div>
            <div className="rp-ph-ttl">Residents</div>
            <div className="rp-ph-sub">Associez les comptes locataires et proprietaires a leurs logements</div>
          </div>
          {canManage ? (
            <button className="rp-btn-primary" type="button" onClick={handleOpenCreate}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Affecter un resident
            </button>
          ) : null}
        </div>

        {error ? <div className="rp-error-banner">{error}</div> : null}
        {success ? <div className="rp-success-banner">{success}</div> : null}

        <div className="rp-stats">
          <StatCard icon="users" tone="i-bl" value={stats.total} label="Comptes residents" />
          <StatCard icon="home" tone="i-bl" value={stats.proprietaires} label="Proprietaires" />
          <StatCard icon="tenant" tone="i-gr" value={stats.locataires} label="Locataires" />
          <StatCard icon="clock" tone="i-am" value={stats.pending} label="En attente" />
        </div>

        <div className="rp-tcard">
          <ResidentFilters
            count={filteredResidents.length}
            filters={filters}
            immeubles={immeubles}
            onChange={handleFilterChange}
          />

          <ResidentsTable
            canEdit={canManage}
            canUnlink={canManage}
            loading={loading}
            residents={filteredResidents}
            onUnlink={setUnlinkingResident}
            onEdit={handleOpenEdit}
          />
        </div>
      </div>

      <ResidentModal
        error={error}
        form={{ ...form, immeubles }}
        loading={saving}
        lots={lots}
        mode={modalMode}
        open={isResidentModalOpen}
        residents={residents}
        onChange={handleChangeForm}
        onClose={() => setResidentModalOpen(false)}
        onSubmit={handleSubmitResident}
      />

      <DeleteResidentModal
        loading={unlinking}
        open={Boolean(unlinkingResident)}
        resident={unlinkingResident}
        onClose={() => setUnlinkingResident(null)}
        onConfirm={handleConfirmUnlink}
      />
    </div>
  );
}

function StatCard({ icon, tone, value, label }) {
  return (
    <div className="rp-sc">
      <div className={`rp-sc-icon ${tone}`}>
        <StatIcon name={icon} />
      </div>
      <div>
        <div className="rp-sc-num">{value}</div>
        <div className="rp-sc-lbl">{label}</div>
      </div>
    </div>
  );
}

function StatIcon({ name }) {
  if (name === 'home') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    );
  }

  if (name === 'tenant') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    );
  }

  if (name === 'clock') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}
