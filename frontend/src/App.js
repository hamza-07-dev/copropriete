import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import PrivateRoute      from './components/PrivateRoute';
import PublicRoute       from './components/PublicRoute';
import RoleRoute         from './components/RoleRoute';
import Layout            from './components/Layout';

// Auth
import Login            from './pages/auth/Login';
import Register         from './pages/auth/Register';
import VerifyEmail      from './pages/auth/VerifyEmail';
import ForgotPassword   from './pages/auth/ForgotPassword';
import ResetPassword    from './pages/auth/ResetPassword';

// Core
import Dashboard        from './pages/Dashboard';
import Unauthorized     from './pages/Unauthorized';

// Profile
import ProfilePage      from './pages/profile/ProfilePage';

// Admin
import VerificationListPage from './pages/admin/VerificationListPage';

// Incidents & messages (all authenticated)
import IncidentList     from './pages/incidents/IncidentList';
import CreateIncident   from './pages/incidents/CreateIncident';
import IncidentDetail   from './pages/incidents/IncidentDetail';
import InternalMessagingPage from './pages/messages/InternalMessagingPage';

// Accessible to all authenticated roles (API scopes data server-side)
import PaiementList      from './pages/paiements/PaiementList';
import AnnonceList       from './pages/annonces/AnnonceList';
import NotificationList  from './pages/notifications/NotificationList';
import DocumentList      from './pages/documents/DocumentList';

// Admin + Syndic
import ImmeubleList      from './pages/immeubles/ImmeubleList';
import LotList           from './pages/lots/LotList';
import ResidentsPage     from './pages/residents/ResidentsPage';

// Admin + Syndic + Comptable (financial)
import ChargeList        from './pages/charges/ChargeList';
import BudgetList        from './pages/budgets/BudgetList';
import DepenseList       from './pages/depenses/DepenseList';
import MyReceiptsPage    from './pages/depenses/MyReceiptsPage';

// Admin only
import UserList          from './pages/users/UserList';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>

          {/* ── Public only (redirect to / when already logged in) ── */}
          <Route element={<PublicRoute />}>
            <Route path="/login"    element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
          </Route>

          {/* ── Always accessible ── */}
          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* ── Protected: any authenticated user ── */}
          <Route element={<PrivateRoute />}>
            <Route element={<Layout />}>

              {/* Dashboard (role-adaptive) */}
              <Route path="/"          element={<Dashboard />} />
              <Route path="/dashboard" element={<Dashboard />} />

              {/* Profile: available to all authenticated users */}
              <Route path="/profile" element={<ProfilePage />} />

              {/* Incidents: all roles see them (API scopes by role) */}
              <Route path="/incidents"     element={<IncidentList />} />
              <Route path="/incidents/new" element={<CreateIncident />} />
              <Route path="/incidents/:id" element={<IncidentDetail />} />

              {/* Messaging: all roles */}
              <Route path="/messages"         element={<InternalMessagingPage />} />
              <Route path="/messages/:userId" element={<Navigate to="/messages" replace />} />

              {/* Notifications: all roles (own only) */}
              <Route path="/notifications" element={<NotificationList />} />

              {/* Annonces: all roles can read; admin+syndic write (handled in component) */}
              <Route path="/annonces" element={<AnnonceList />} />

              {/* Documents: read for all (admin+syndic can upload) */}
              <Route path="/documents" element={<DocumentList />} />

              {/* Paiements: all roles (API scopes — residents see own, others see all) */}
              <Route path="/paiements" element={<PaiementList />} />

              {/* ── Admin + Syndic: building management ── */}
              <Route element={<RoleRoute roles={['admin', 'syndic']} />}>
                <Route path="/immeubles"     element={<ImmeubleList />} />
                <Route path="/lots"          element={<LotList />} />
                <Route path="/residents"     element={<ResidentsPage />} />
              </Route>

              {/* ── Admin + Syndic + Comptable: financial ── */}
              <Route element={<RoleRoute roles={['admin', 'syndic', 'comptable']} />}>
                <Route path="/charges"  element={<ChargeList />} />
                <Route path="/budgets"  element={<BudgetList />} />
                <Route path="/depenses" element={<DepenseList />} />
              </Route>

              {/* ── Prestataire: payment receipts ── */}
              <Route element={<RoleRoute roles={['prestataire']} />}>
                <Route path="/mes-recus" element={<MyReceiptsPage />} />
              </Route>

              {/* ── Admin only: user management + verification ── */}
              <Route element={<RoleRoute roles={['admin']} />}>
                <Route path="/users"               element={<UserList />} />
                <Route path="/admin/verifications" element={<VerificationListPage />} />
              </Route>

            </Route>
          </Route>

          {/* ── Fallback ── */}
          <Route path="*" element={<Navigate to="/" replace />} />

        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
