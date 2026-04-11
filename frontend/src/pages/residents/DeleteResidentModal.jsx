export default function DeleteResidentModal({
  loading,
  open,
  resident,
  onClose,
  onConfirm,
}) {
  if (!open || !resident) return null;

  return (
    <div className="rp-modal-overlay" onClick={onClose}>
      <div className="rp-modal rp-modal-sm" onClick={(event) => event.stopPropagation()}>
        <div className="rp-modal-header">
          <div>
            <h3>Retirer l affectation</h3>
            <p>Le compte utilisateur restera actif dans la plateforme.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer">x</button>
        </div>

        <div className="rp-delete-copy">
          Voulez-vous retirer l affectation de <strong>{resident.nomComplet}</strong> ?
        </div>

        <div className="rp-modal-actions">
          <button className="rp-modal-cancel" type="button" onClick={onClose} disabled={loading}>
            Annuler
          </button>
          <button className="rp-modal-submit rp-modal-danger" type="button" onClick={onConfirm} disabled={loading}>
            {loading ? 'Retrait...' : 'Retirer'}
          </button>
        </div>
      </div>
    </div>
  );
}
