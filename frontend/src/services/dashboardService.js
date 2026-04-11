import api from './api';

/**
 * GET /dashboard
 * The backend returns a role-filtered payload automatically:
 *   admin/syndic  → { incidents_en_cours, incidents_signales, impayes,
 *                     total_charges_annee, total_paiements_annee,
 *                     recents_incidents, depenses_mois }
 *   comptable     → { total_charges, total_paiements, total_depenses, solde,
 *                     impayes_count, depenses_par_mois }
 *   prestataire   → { mes_incidents, notifications_non_lues }
 *   resident      → { mes_incidents, notifications_non_lues, mes_paiements,
 *                     documents_recents }
 */
export async function getStats() {
  const { data } = await api.get('/dashboard');
  return data.data;
}

/**
 * GET /dashboard/me
 * Resident-specific endpoint returning only data belonging to the
 * authenticated proprietaire or locataire. Falls back to /dashboard
 * if the dedicated route is not yet available on the backend.
 */
export async function getMyStats() {
  try {
    const { data } = await api.get('/dashboard/me');
    return data.data;
  } catch (err) {
    if (err.response?.status === 404) {
      // Backend route not yet implemented — fall through to generic endpoint
      const { data } = await api.get('/dashboard');
      return data.data;
    }
    throw err;
  }
}
