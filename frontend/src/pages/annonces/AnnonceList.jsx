import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { createAnnonce, deleteAnnonce, getAnnonces, updateAnnonce } from '../../services/annonceService';
import { getImmeubles } from '../../services/immeubleService';

function formatDate(value) {
  if (!value) return 'Date à confirmer';
  return new Date(value).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function formatTime(value) {
  if (!value) return 'Heure à confirmer';
  return value.slice(0, 5);
}

function normalizeType(type) {
  switch (type) {
    case 'meeting':
    case 'assemblee':
      return 'meeting';
    case 'alert':
    case 'coupure':
      return 'alert';
    default:
      return 'info';
  }
}

function getTypeMeta(type) {
  switch (normalizeType(type)) {
    case 'meeting':
      return { label: 'Réunion', bg: '#eff6ff', color: '#2563eb', border: '#bfdbfe' };
    case 'alert':
      return { label: 'Alerte', bg: '#fef2f2', color: '#dc2626', border: '#fecaca' };
    default:
      return { label: 'Info', bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' };
  }
}

function sortAnnonces(items) {
  return [...items].sort((a, b) => {
    const aDate = a.date_event ? new Date(`${a.date_event}T${a.time_event || '00:00'}`) : null;
    const bDate = b.date_event ? new Date(`${b.date_event}T${b.time_event || '00:00'}`) : null;

    if (aDate && bDate) return aDate - bDate;
    if (aDate) return -1;
    if (bDate) return 1;

    return new Date(b.date_publication || b.created_at || 0) - new Date(a.date_publication || a.created_at || 0);
  });
}

const initialForm = {
  titre: '',
  contenu: '',
  type: 'meeting',
  date_event: '',
  time_event: '',
  location: '',
  id_immeuble: '',
  is_public: true,
};

function AnnonceModal({ open, mode, form, immeubles, isSyndic, submitting, error, onClose, onChange, onSubmit }) {
  if (!open) return null;

  const isMeeting = normalizeType(form.type) === 'meeting';

  return (
    <div style={s.modalBackdrop} onClick={onClose}>
      <div style={s.modal} onClick={(event) => event.stopPropagation()}>
        <div style={s.modalHeader}>
          <div>
            <h2 style={s.modalTitle}>{mode === 'edit' ? 'Modifier l’annonce' : 'Nouvelle annonce'}</h2>
            <p style={s.modalSub}>Publiez ici réunions, événements et alertes visibles par les utilisateurs autorisés.</p>
          </div>
          <button type="button" style={s.closeBtn} onClick={onClose}>×</button>
        </div>

        {error ? <div style={s.errorBanner}>{error}</div> : null}

        <form onSubmit={onSubmit} style={s.form}>
          <label style={s.label}>
            <span>Titre</span>
            <input style={s.input} name="titre" value={form.titre} onChange={onChange} placeholder="Assemblée générale extraordinaire" />
          </label>

          <label style={s.label}>
            <span>Description</span>
            <textarea style={s.textarea} name="contenu" value={form.contenu} onChange={onChange} placeholder="Décrivez les informations à partager." />
          </label>

          <div style={s.grid2}>
            <label style={s.label}>
              <span>Type</span>
              <select style={s.input} name="type" value={form.type} onChange={onChange}>
                <option value="meeting">Réunion</option>
                <option value="info">Information</option>
                <option value="alert">Alerte</option>
              </select>
            </label>

            <label style={s.label}>
              <span>Immeuble</span>
              <select style={s.input} name="id_immeuble" value={form.id_immeuble} onChange={onChange}>
                <option value="">{isSyndic ? 'Sélectionner un immeuble' : 'Sélectionner un immeuble'}</option>
                {immeubles.map((immeuble) => (
                  <option key={immeuble.id_immeuble} value={immeuble.id_immeuble}>
                    {immeuble.nom}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div style={s.grid3}>
            <label style={s.label}>
              <span>Date</span>
              <input style={s.input} type="date" name="date_event" value={form.date_event} onChange={onChange} />
            </label>

            <label style={s.label}>
              <span>Heure</span>
              <input style={s.input} type="time" name="time_event" value={form.time_event} onChange={onChange} />
            </label>

            <label style={s.label}>
              <span>Lieu</span>
              <input style={s.input} name="location" value={form.location} onChange={onChange} placeholder="Salle commune" />
            </label>
          </div>

          <label style={s.checkboxRow}>
            <input type="checkbox" name="is_public" checked={form.is_public} onChange={onChange} />
            <span>Annonce publique</span>
          </label>

          {isMeeting ? <div style={s.infoBanner}>Pour une réunion, la date est obligatoire. L’heure et le lieu restent fortement recommandés.</div> : null}

          <div style={s.modalActions}>
            <button type="button" style={s.btnSecondary} onClick={onClose}>Annuler</button>
            <button type="submit" style={s.btnPrimary} disabled={submitting}>
              {submitting ? 'Enregistrement…' : mode === 'edit' ? 'Mettre à jour' : 'Publier'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div style={s.empty}>
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: 12 }}>
        <path d="M11 5L6 9H2v6h4l5 4V5z" />
        <path d="M19.07 4.93a10 10 0 010 14.14" />
      </svg>
      <p style={{ margin: 0, color: '#9ca3af', fontSize: 14 }}>Aucune annonce disponible.</p>
    </div>
  );
}

export default function AnnonceList() {
  const { isAdminOrSyndic, user } = useAuth();
  const [annonces, setAnnonces] = useState([]);
  const [immeubles, setImmeubles] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [expanded, setExpanded] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [deleting, setDeleting] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAnnonces = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await getAnnonces(page);
      const paginator = response.data?.data ?? {};
      setAnnonces(paginator.data ?? []);
      setMeta(paginator);
    } catch {
      setError('Impossible de charger les annonces.');
    } finally {
      setLoading(false);
    }
  }, [page]);

  const loadImmeubles = useCallback(async () => {
    if (!isAdminOrSyndic) return;

    try {
      const response = await getImmeubles(1);
      const rows = response.data?.data?.data ?? response.data?.data ?? [];
      setImmeubles(Array.isArray(rows) ? rows : []);
    } catch {
      setImmeubles([]);
    }
  }, [isAdminOrSyndic]);

  useEffect(() => {
    loadAnnonces();
  }, [loadAnnonces]);

  useEffect(() => {
    loadImmeubles();
  }, [loadImmeubles]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();

    return sortAnnonces(
      annonces.filter((annonce) => {
        const normalizedType = normalizeType(annonce.type);
        const matchesType = typeFilter === 'all' || normalizedType === typeFilter;
        const haystack = [
          annonce.titre,
          annonce.title,
          annonce.contenu,
          annonce.content,
          annonce.location,
          annonce.immeuble?.nom,
        ].filter(Boolean).join(' ').toLowerCase();

        return matchesType && (!query || haystack.includes(query));
      })
    );
  }, [annonces, search, typeFilter]);

  const openCreateModal = () => {
    setModalMode('create');
    setEditingId(null);
    setModalError('');
    setForm({
      ...initialForm,
      id_immeuble: immeubles[0]?.id_immeuble ? String(immeubles[0].id_immeuble) : '',
    });
    setModalOpen(true);
  };

  const openEditModal = (annonce) => {
    setModalMode('edit');
    setEditingId(annonce.id_annonce);
    setModalError('');
    setForm({
      titre: annonce.titre ?? annonce.title ?? '',
      contenu: annonce.contenu ?? annonce.content ?? '',
      type: normalizeType(annonce.type),
      date_event: annonce.date_event ?? '',
      time_event: annonce.time_event ? annonce.time_event.slice(0, 5) : '',
      location: annonce.location ?? '',
      id_immeuble: annonce.id_immeuble ? String(annonce.id_immeuble) : '',
      is_public: annonce.is_public ?? true,
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setSubmitting(false);
    setModalError('');
  };

  const handleFormChange = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer cette annonce ?')) return;
    setDeleting(id);
    try {
      await deleteAnnonce(id);
      setFeedback('Annonce supprimée.');
      loadAnnonces();
    } catch {
      setError('Erreur lors de la suppression de l’annonce.');
    } finally {
      setDeleting(null);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setModalError('');

    if (!form.titre.trim()) {
      setModalError('Le titre est obligatoire.');
      setSubmitting(false);
      return;
    }

    if (!form.contenu.trim()) {
      setModalError('La description est obligatoire.');
      setSubmitting(false);
      return;
    }

    if (!form.id_immeuble) {
      setModalError('Veuillez sélectionner un immeuble.');
      setSubmitting(false);
      return;
    }

    if (normalizeType(form.type) === 'meeting' && !form.date_event) {
      setModalError('La date est obligatoire pour une réunion.');
      setSubmitting(false);
      return;
    }

    const payload = {
      ...form,
      date_publication: new Date().toISOString().slice(0, 10),
    };

    try {
      if (modalMode === 'edit' && editingId) {
        await updateAnnonce(editingId, payload);
        setFeedback('Annonce mise à jour.');
      } else {
        await createAnnonce(payload);
        setFeedback('Annonce publiée.');
      }

      closeModal();
      loadAnnonces();
    } catch (requestError) {
      setModalError(requestError.response?.data?.message ?? 'Impossible d’enregistrer cette annonce.');
      setSubmitting(false);
    }
  };

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <h1 style={s.title}>Annonces</h1>
          <p style={s.sub}>Réunions, événements et communications générales de la copropriété.</p>
        </div>

        {isAdminOrSyndic ? (
          <button style={s.btnPrimary} onClick={openCreateModal}>+ Nouvelle annonce</button>
        ) : null}
      </div>

      {feedback ? <div style={s.successBanner}>{feedback}</div> : null}
      {error ? <div style={s.errorBanner}>{error}</div> : null}

      <div style={s.toolbar}>
        <input
          style={s.input}
          placeholder="Rechercher par titre, lieu ou immeuble…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select style={s.filter} value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
          <option value="all">Toutes</option>
          <option value="meeting">Réunions</option>
          <option value="info">Informations</option>
          <option value="alert">Alertes</option>
        </select>
      </div>

      <div style={s.list}>
        {loading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <div key={index} style={s.card}>
              <div style={s.skeletonTitle} />
              <div style={s.skeletonLine} />
              <div style={{ ...s.skeletonLine, width: '50%' }} />
            </div>
          ))
        ) : visible.length === 0 ? (
          <EmptyState />
        ) : (
          visible.map((annonce) => {
            const isOpen = expanded === annonce.id_annonce;
            const content = annonce.contenu ?? annonce.content ?? '';
            const preview = content.length > 220 ? `${content.slice(0, 220)}…` : content;
            const typeMeta = getTypeMeta(annonce.type);

            return (
              <div key={annonce.id_annonce} style={s.card}>
                <div style={s.cardHeader}>
                  <div style={s.iconWrap}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M11 5L6 9H2v6h4l5 4V5z" />
                      <path d="M19.07 4.93a10 10 0 010 14.14" />
                      <path d="M15.54 8.46a5 5 0 010 7.07" />
                    </svg>
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={s.cardTopRow}>
                      <div style={s.cardTitle}>{annonce.titre ?? annonce.title}</div>
                      <span style={{ ...s.badge, background: typeMeta.bg, color: typeMeta.color, borderColor: typeMeta.border }}>
                        {typeMeta.label}
                      </span>
                    </div>

                    <div style={s.cardMeta}>
                      <span>{formatDate(annonce.date_event || annonce.date_publication || annonce.created_at)}</span>
                      <span style={s.metaSep}>•</span>
                      <span>{formatTime(annonce.time_event)}</span>
                      {annonce.location ? (
                        <>
                          <span style={s.metaSep}>•</span>
                          <span>{annonce.location}</span>
                        </>
                      ) : null}
                      {annonce.immeuble?.nom ? (
                        <>
                          <span style={s.metaSep}>•</span>
                          <span>{annonce.immeuble.nom}</span>
                        </>
                      ) : null}
                    </div>
                  </div>

                  {isAdminOrSyndic ? (
                    <div style={s.actions}>
                      <button style={s.btnSm} onClick={() => openEditModal(annonce)}>Modifier</button>
                      <button style={s.btnDanger} disabled={deleting === annonce.id_annonce} onClick={() => handleDelete(annonce.id_annonce)}>
                        {deleting === annonce.id_annonce ? '…' : 'Supprimer'}
                      </button>
                    </div>
                  ) : null}
                </div>

                <p style={s.content}>{isOpen ? content : preview}</p>

                {content.length > 220 ? (
                  <button style={s.btnLink} onClick={() => setExpanded(isOpen ? null : annonce.id_annonce)}>
                    {isOpen ? 'Réduire' : 'Lire la suite →'}
                  </button>
                ) : null}

                <div style={s.footerMeta}>
                  <span>Publié par {annonce.auteur?.name ?? 'Administration'}</span>
                  <span style={s.metaSep}>•</span>
                  <span>{annonce.is_public ? 'Visible pour tous' : 'Annonce ciblée'}</span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {meta?.last_page > 1 ? (
        <div style={s.pagination}>
          <button style={s.pageBtn} disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>← Précédent</button>
          <span style={s.pageInfo}>Page {meta.current_page} / {meta.last_page}</span>
          <button style={s.pageBtn} disabled={page >= meta.last_page} onClick={() => setPage((current) => current + 1)}>Suivant →</button>
        </div>
      ) : null}

      <AnnonceModal
        open={modalOpen}
        mode={modalMode}
        form={form}
        immeubles={immeubles}
        isSyndic={user?.role === 'syndic'}
        submitting={submitting}
        error={modalError}
        onClose={closeModal}
        onChange={handleFormChange}
        onSubmit={handleSubmit}
      />
    </div>
  );
}

const s = {
  page: { maxWidth: 980, margin: '0 auto', fontFamily: "'Segoe UI', system-ui, sans-serif" },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24, flexWrap: 'wrap', gap: 12 },
  title: { margin: '0 0 4px', fontSize: 22, fontWeight: 700, color: '#111827' },
  sub: { margin: 0, fontSize: 13, color: '#6b7280' },
  toolbar: { display: 'grid', gridTemplateColumns: '1fr 190px', gap: 12, marginBottom: 20 },
  input: { width: '100%', boxSizing: 'border-box', padding: '9px 14px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'inherit', background: '#fff' },
  filter: { width: '100%', boxSizing: 'border-box', padding: '9px 14px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 14, outline: 'none', fontFamily: 'inherit', background: '#fff' },
  list: { display: 'flex', flexDirection: 'column', gap: 12 },
  card: { background: '#fff', borderRadius: 12, border: '1px solid #f3f4f6', boxShadow: '0 1px 4px rgba(0,0,0,0.07)', padding: 20 },
  cardHeader: { display: 'flex', alignItems: 'flex-start', gap: 14, marginBottom: 12 },
  iconWrap: { width: 40, height: 40, borderRadius: 10, background: '#fefce8', color: '#ca8a04', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  cardTopRow: { display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', marginBottom: 4 },
  cardTitle: { fontSize: 16, fontWeight: 700, color: '#111827' },
  cardMeta: { display: 'flex', gap: 6, fontSize: 12, color: '#6b7280', alignItems: 'center', flexWrap: 'wrap' },
  content: { margin: '0 0 8px', fontSize: 14, color: '#374151', lineHeight: 1.6 },
  footerMeta: { display: 'flex', gap: 6, fontSize: 12, color: '#9ca3af', alignItems: 'center', flexWrap: 'wrap' },
  metaSep: { color: '#d1d5db' },
  badge: { display: 'inline-flex', alignItems: 'center', padding: '4px 10px', borderRadius: 999, border: '1px solid transparent', fontSize: 12, fontWeight: 700 },
  actions: { display: 'flex', gap: 6, flexShrink: 0 },
  btnPrimary: { background: 'linear-gradient(135deg, #1e3a5f, #2d6a9f)', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 18px', fontSize: 14, fontWeight: 600, cursor: 'pointer' },
  btnSecondary: { background: '#fff', color: '#374151', border: '1px solid #e5e7eb', borderRadius: 8, padding: '10px 16px', fontSize: 14, fontWeight: 600, cursor: 'pointer' },
  btnSm: { background: '#f3f4f6', color: '#374151', border: 'none', borderRadius: 6, padding: '5px 12px', fontSize: 12, fontWeight: 500, cursor: 'pointer' },
  btnDanger: { background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', borderRadius: 6, padding: '5px 12px', fontSize: 12, fontWeight: 500, cursor: 'pointer' },
  btnLink: { background: 'none', border: 'none', color: '#2d6a9f', fontSize: 13, fontWeight: 600, cursor: 'pointer', padding: 0 },
  successBanner: { background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#15803d', borderRadius: 10, padding: '12px 16px', marginBottom: 20, fontSize: 14 },
  errorBanner: { background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: 10, padding: '12px 16px', marginBottom: 20, fontSize: 14 },
  infoBanner: { background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', borderRadius: 10, padding: '12px 14px', fontSize: 13 },
  empty: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 20px', background: '#fff', borderRadius: 12, border: '1px solid #f3f4f6' },
  pagination: { display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, padding: '24px 0' },
  pageBtn: { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 6, padding: '7px 16px', fontSize: 13, cursor: 'pointer', fontWeight: 500, color: '#374151' },
  pageInfo: { fontSize: 13, color: '#6b7280', fontWeight: 500 },
  modalBackdrop: { position: 'fixed', inset: 0, background: 'rgba(17,24,39,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, zIndex: 1000 },
  modal: { width: '100%', maxWidth: 760, maxHeight: '90vh', overflowY: 'auto', background: '#fff', borderRadius: 18, boxShadow: '0 25px 60px rgba(15,23,42,0.25)', padding: 24 },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 18 },
  modalTitle: { margin: '0 0 4px', fontSize: 22, fontWeight: 700, color: '#111827' },
  modalSub: { margin: 0, fontSize: 13, color: '#6b7280', lineHeight: 1.5 },
  closeBtn: { width: 34, height: 34, borderRadius: 999, border: '1px solid #e5e7eb', background: '#fff', color: '#6b7280', fontSize: 22, lineHeight: 1, cursor: 'pointer' },
  form: { display: 'flex', flexDirection: 'column', gap: 16 },
  label: { display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13, fontWeight: 600, color: '#374151' },
  textarea: { width: '100%', minHeight: 120, boxSizing: 'border-box', padding: '12px 14px', border: '1px solid #e5e7eb', borderRadius: 10, fontSize: 14, lineHeight: 1.6, fontFamily: 'inherit', resize: 'vertical', outline: 'none' },
  grid2: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 },
  grid3: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 14 },
  checkboxRow: { display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: '#374151' },
  modalActions: { display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 },
  skeletonTitle: { height: 18, width: '45%', borderRadius: 6, background: '#e5e7eb', marginBottom: 10 },
  skeletonLine: { height: 14, width: '75%', borderRadius: 6, background: '#eef2f7', marginBottom: 8 },
};
