import { useAuth } from '../../context/AuthContext';

/**
 * Inline role gate for conditionally rendering UI elements.
 *
 * Props:
 *   roles    {string[]}  — one or more role strings that are allowed to see children
 *   fallback {ReactNode} — what to render when the role does not match (default: null)
 *
 * Usage examples:
 *
 *   // Hide a button from non-admins — renders nothing if role doesn't match
 *   <RoleGuard roles={['admin']}>
 *     <button onClick={deleteUser}>Supprimer</button>
 *   </RoleGuard>
 *
 *   // Show a lock notice to unauthorised roles
 *   <RoleGuard roles={['admin', 'syndic']} fallback={<p>Accès restreint</p>}>
 *     <FinancialTable />
 *   </RoleGuard>
 *
 *   // Gate an entire section inside a page
 *   <RoleGuard roles={['admin', 'syndic', 'comptable']}>
 *     <ChargesSection />
 *   </RoleGuard>
 */
export default function RoleGuard({ roles = [], fallback = null, children }) {
  const { hasRole } = useAuth();
  return hasRole(roles) ? children : fallback;
}
