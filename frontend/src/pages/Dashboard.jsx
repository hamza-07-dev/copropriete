import { useEffect, useMemo, useState } from 'react';
import DashboardHeader from '../components/dashboard/DashboardHeader';
import FinancialStats from '../components/dashboard/FinancialStats';
import RecentDocuments from '../components/dashboard/RecentDocuments';
import RecentIncidents from '../components/dashboard/RecentIncidents';
import ResidentDashboard from '../components/dashboard/ResidentDashboard';
import StatCard from '../components/dashboard/StatCard';
import { useAuth } from '../context/AuthContext';
import { getStats } from '../services/dashboardService';
import './dashboard.css';

const ROLE_LABELS = {
  admin: 'Admin',
  syndic: 'Syndic',
  proprietaire: 'Copropriétaire',
  locataire: 'Locataire',
  prestataire: 'Prestataire',
  comptable: 'Comptable',
};

const ROLE_TONES = {
  admin: { background: '#fef2f2', color: '#dc2626' },
  syndic: { background: '#eff6ff', color: '#2563eb' },
  proprietaire: { background: '#ecfdf5', color: '#047857' },
  locataire: { background: '#fefce8', color: '#b45309' },
  prestataire: { background: '#f5f3ff', color: '#7c3aed' },
  comptable: { background: '#fff7ed', color: '#ea580c' },
};

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const role = user?.role;

  useEffect(() => {
    let cancelled = false;

    if (!role) return undefined;

    setLoading(true);
    setError('');

    getStats()
      .then((data) => {
        if (!cancelled) {
          setStats(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Impossible de charger le tableau de bord pour le moment.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [role]);

  const view = useMemo(() => buildDashboardView(role, stats), [role, stats]);
  const currentDate = useMemo(
    () =>
      new Date().toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    []
  );

  const action = getHeaderAction(role);
  const roleTone = ROLE_TONES[role] ?? { background: '#e2e8f0', color: '#334155' };

  return (
    <div className="dashboard-page">
      <DashboardHeader
        user={user}
        roleLabel={ROLE_LABELS[role] ?? role ?? 'Utilisateur'}
        roleTone={roleTone}
        currentDate={currentDate}
        action={action}
      />

      {error ? (
        <div className="dashboard-error">
          <strong>Erreur :</strong> {error}
          <button className="dashboard-error__retry" type="button" onClick={() => window.location.reload()}>
            Réessayer
          </button>
        </div>
      ) : null}

      <section className="dashboard-stats-grid">
        {view.cards.map((card) => (
          <StatCard
            key={card.label}
            label={card.label}
            value={card.value}
            helper={card.helper}
            icon={card.icon}
            tone={card.tone}
            loading={loading}
          />
        ))}
      </section>

      {view.primaryPanels.length > 0 ? (
        <section className={`dashboard-panels ${view.primaryPanels.length === 1 ? 'dashboard-panels--single' : ''}`}>
          {view.showIncidents ? (
            <RecentIncidents
              incidents={view.incidents}
              loading={loading}
              title={view.incidentsTitle}
              emptyText={view.incidentsEmptyText}
            />
          ) : null}

          {view.showDocuments ? (
            <RecentDocuments
              documents={view.documents}
              loading={loading}
              title={view.documentsTitle}
              emptyText={view.documentsEmptyText}
            />
          ) : null}
        </section>
      ) : null}

      {view.showResidentDashboard ? (
        <ResidentDashboard
          role={role}
          annonces={stats?.annonces ?? []}
          paiements={stats?.mes_paiements ?? []}
          loading={loading}
        />
      ) : null}

      {view.showFinancialStats ? (
        <FinancialStats
          stats={stats}
          loading={loading}
        />
      ) : null}

      {!view.primaryPanels.length && !view.showResidentDashboard && !view.showFinancialStats ? (
        <section className="dashboard-empty-state">
          Aucune donnée n’est disponible pour votre profil pour le moment.
        </section>
      ) : null}
    </div>
  );
}

function buildDashboardView(role, stats) {
  const documents = stats?.documents_recents ?? [];
  const residentIncidents = stats?.mes_incidents ?? [];
  const notifications = stats?.notifications_non_lues ?? 0;

  if (role === 'admin' || role === 'syndic') {
    return {
      cards: [
        {
          label: 'Immeubles',
          value: formatNumber(stats?.immeubles_total),
          helper: 'dans votre périmètre',
          icon: 'building',
          tone: '#2563eb',
        },
        {
          label: 'Lots libres',
          value: formatNumber(stats?.lots_libres),
          helper: `charges ${formatCurrency(stats?.total_charges_annee)}`,
          icon: 'grid',
          tone: '#7c3aed',
        },
        {
          label: 'Incidents ouverts',
          value: formatNumber(stats?.incidents_en_cours),
          helper: `${formatNumber(stats?.incidents_signales)} signalés`,
          icon: 'alert',
          tone: '#dc2626',
        },
        {
          label: 'Impayés',
          value: formatNumber(resolveImpayesCount(stats?.impayes)),
          helper: `paiements ${formatCurrency(stats?.total_paiements_annee)}`,
          icon: 'money',
          tone: '#ea580c',
        },
      ],
      incidents: stats?.recents_incidents ?? [],
      incidentsTitle: 'Incidents récents',
      incidentsEmptyText: 'Aucun incident récent.',
      documents,
      documentsTitle: 'Documents récents',
      documentsEmptyText: 'Aucun document récent.',
      showIncidents: true,
      showDocuments: true,
      showResidentDashboard: false,
      showFinancialStats: false,
      primaryPanels: ['incidents', 'documents'],
    };
  }

  if (role === 'comptable') {
    return {
      cards: [
        {
          label: 'Charges',
          value: formatCurrency(stats?.total_charges),
          helper: `année ${new Date().getFullYear()}`,
          icon: 'receipt',
          tone: '#2563eb',
        },
        {
          label: 'Paiements',
          value: formatCurrency(stats?.total_paiements),
          helper: `année ${new Date().getFullYear()}`,
          icon: 'check',
          tone: '#16a34a',
        },
        {
          label: 'Dépenses',
          value: formatCurrency(stats?.total_depenses),
          helper: `ce mois ${formatCurrency(currentMonthSpend(stats?.depenses_par_mois))}`,
          icon: 'money',
          tone: '#7c3aed',
        },
        {
          label: 'Solde',
          value: formatCurrency(stats?.solde),
          helper: `${formatNumber(stats?.impayes_count)} impayés`,
          icon: 'grid',
          tone: '#ea580c',
        },
      ],
      incidents: [],
      incidentsTitle: '',
      incidentsEmptyText: '',
      documents: [],
      documentsTitle: '',
      documentsEmptyText: '',
      showIncidents: false,
      showDocuments: false,
      showResidentDashboard: false,
      showFinancialStats: true,
      primaryPanels: [],
    };
  }

  if (role === 'prestataire') {
    return {
      cards: [
        {
          label: 'Interventions en cours',
          value: formatNumber(
            residentIncidents.filter((incident) => normalizeStatus(incident.statut) === 'en_cours').length
          ),
          helper: 'assignées maintenant',
          icon: 'tool',
          tone: '#2563eb',
        },
        {
          label: 'Mes incidents',
          value: formatNumber(residentIncidents.length),
          helper: 'historique récent',
          icon: 'alert',
          tone: '#7c3aed',
        },
        {
          label: 'Documents',
          value: formatNumber(documents.length),
          helper: 'visibles pour votre profil',
          icon: 'doc',
          tone: '#16a34a',
        },
        {
          label: 'Notifications',
          value: formatNumber(notifications),
          helper: 'non lues',
          icon: 'bell',
          tone: '#ea580c',
        },
      ],
      incidents: residentIncidents,
      incidentsTitle: 'Interventions assignées',
      incidentsEmptyText: 'Aucune intervention assignée.',
      documents,
      documentsTitle: 'Documents récents',
      documentsEmptyText: 'Aucun document récent.',
      showIncidents: true,
      showDocuments: true,
      showResidentDashboard: true,
      showFinancialStats: false,
      primaryPanels: ['incidents', 'documents'],
    };
  }

  return {
    cards: [
      {
        label: 'Mes incidents',
        value: formatNumber(residentIncidents.length),
        helper: 'historique récent',
        icon: 'alert',
        tone: '#dc2626',
      },
      {
        label: 'Documents',
        value: formatNumber(documents.length),
        helper: 'liés à votre copropriété',
        icon: 'doc',
        tone: '#16a34a',
      },
      {
        label: 'Paiements',
        value: formatNumber(stats?.mes_paiements?.length),
        helper: 'écritures récentes',
        icon: 'money',
        tone: '#2563eb',
      },
      {
        label: 'Notifications',
        value: formatNumber(notifications),
        helper: 'non lues',
        icon: 'bell',
        tone: '#ea580c',
      },
    ],
    incidents: residentIncidents,
    incidentsTitle: 'Mes incidents',
    incidentsEmptyText: 'Aucun incident récent.',
    documents,
    documentsTitle: 'Mes documents',
    documentsEmptyText: 'Aucun document récent.',
    showIncidents: true,
    showDocuments: true,
    showResidentDashboard: true,
    showFinancialStats: false,
    primaryPanels: ['incidents', 'documents'],
  };
}

function getHeaderAction(role) {
  if (role === 'admin' || role === 'syndic' || role === 'locataire' || role === 'proprietaire') {
    return { to: '/incidents/new', label: '+ Déclarer un incident' };
  }

  return null;
}

function normalizeStatus(value) {
  if (!value) return '';
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function resolveImpayesCount(impayes) {
  if (!impayes) return null;
  if (typeof impayes.total === 'number') return impayes.total;
  if (Array.isArray(impayes.data)) return impayes.data.length;
  return null;
}

function currentMonthSpend(months) {
  if (!Array.isArray(months)) return null;
  const currentMonth = new Date().getMonth() + 1;
  const entry = months.find((item) => Number(item.mois) === currentMonth);
  return entry?.total ?? null;
}

function formatNumber(value) {
  if (value == null) return '—';
  return new Intl.NumberFormat('fr-FR').format(value);
}

function formatCurrency(value) {
  if (value == null) return '—';
  return `${new Intl.NumberFormat('fr-FR').format(value)} DH`;
}
