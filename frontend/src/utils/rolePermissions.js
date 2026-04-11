/**
 * Role-based permission matrix for the copropriété application.
 *
 * Structure: PERMISSIONS[page][role] = { canCreate, canEdit, canDelete, canViewAll, canExport }
 *
 * Source of truth: backend route middleware in routes/api.php
 *   • admin only           → users
 *   • admin + syndic       → immeubles, lots, depenses, documents
 *   • admin + comptable    → finance writes (charges, charge templates, paiements)
 *   • syndic               → scoped finance supervision
 *   • all authenticated    → incidents, messages, notifications, annonces
 */

const FULL = { canCreate: true, canEdit: true, canDelete: true, canViewAll: true, canExport: true };
const READ_EXPORT = { canCreate: false, canEdit: false, canDelete: false, canViewAll: true, canExport: true };
const READ_ONLY = { canCreate: false, canEdit: false, canDelete: false, canViewAll: true, canExport: false };
const OWN_READ = { canCreate: false, canEdit: false, canDelete: false, canViewAll: false, canExport: false };
const NO_ACCESS = { canCreate: false, canEdit: false, canDelete: false, canViewAll: false, canExport: false };

export const PERMISSIONS = {
  dashboard: {
    admin: { ...FULL, canCreate: false, canEdit: false, canDelete: false },
    syndic: { ...FULL, canCreate: false, canEdit: false, canDelete: false },
    comptable: { ...READ_EXPORT },
    proprietaire: { ...OWN_READ },
    locataire: { ...OWN_READ },
    prestataire: { ...OWN_READ },
  },

  incidents: {
    admin: { ...FULL },
    syndic: { ...FULL },
    comptable: { ...NO_ACCESS },
    proprietaire: { canCreate: true, canEdit: false, canDelete: false, canViewAll: false, canExport: false },
    locataire: { canCreate: true, canEdit: false, canDelete: false, canViewAll: false, canExport: false },
    prestataire: { canCreate: false, canEdit: true, canDelete: false, canViewAll: false, canExport: false },
  },

  paiements: {
    admin: { ...FULL },
    syndic: { ...READ_EXPORT },
    comptable: { ...FULL },
    proprietaire: { canCreate: true, canEdit: false, canDelete: false, canViewAll: false, canExport: false },
    locataire: { canCreate: true, canEdit: false, canDelete: false, canViewAll: false, canExport: false },
    prestataire: { ...NO_ACCESS },
  },

  messages: {
    admin: { canCreate: true, canEdit: true, canDelete: true, canViewAll: true, canExport: false },
    syndic: { canCreate: true, canEdit: true, canDelete: true, canViewAll: true, canExport: false },
    comptable: { canCreate: true, canEdit: true, canDelete: false, canViewAll: false, canExport: false },
    proprietaire: { canCreate: true, canEdit: true, canDelete: false, canViewAll: false, canExport: false },
    locataire: { canCreate: true, canEdit: true, canDelete: false, canViewAll: false, canExport: false },
    prestataire: { canCreate: true, canEdit: true, canDelete: false, canViewAll: false, canExport: false },
  },

  documents: {
    admin: { ...FULL },
    syndic: { ...FULL },
    comptable: { ...READ_EXPORT },
    proprietaire: { ...READ_ONLY },
    locataire: { ...READ_ONLY },
    prestataire: { ...READ_ONLY },
  },

  immeubles: {
    admin: { ...FULL },
    syndic: { ...FULL },
    comptable: { ...READ_EXPORT },
    proprietaire: { ...READ_ONLY },
    locataire: { ...READ_ONLY },
    prestataire: { ...READ_ONLY },
  },

  lots: {
    admin: { ...FULL },
    syndic: { ...FULL },
    comptable: { ...READ_EXPORT },
    proprietaire: { canCreate: false, canEdit: false, canDelete: false, canViewAll: false, canExport: false },
    locataire: { canCreate: false, canEdit: false, canDelete: false, canViewAll: false, canExport: false },
    prestataire: { ...NO_ACCESS },
  },

  charges: {
    admin: { ...FULL },
    syndic: { ...READ_EXPORT },
    comptable: { ...FULL },
    proprietaire: { ...OWN_READ },
    locataire: { ...OWN_READ },
    prestataire: { ...NO_ACCESS },
  },

  depenses: {
    admin: { ...FULL },
    syndic: { ...FULL },
    comptable: { ...READ_EXPORT },
    proprietaire: { ...NO_ACCESS },
    locataire: { ...NO_ACCESS },
    prestataire: { ...NO_ACCESS },
  },

  users: {
    admin: { ...FULL },
    syndic: { ...NO_ACCESS },
    comptable: { ...NO_ACCESS },
    proprietaire: { ...NO_ACCESS },
    locataire: { ...NO_ACCESS },
    prestataire: { ...NO_ACCESS },
  },
};

export function getPermissions(page, role) {
  return PERMISSIONS[page]?.[role] ?? NO_ACCESS;
}
