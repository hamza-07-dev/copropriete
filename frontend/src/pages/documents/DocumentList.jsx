import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import api from '../../services/api';
import { createDocument, deleteDocument, downloadDocument, getDocuments } from '../../services/documentService';
import { useAuth } from '../../context/AuthContext';
import DocumentsTable from './DocumentsTable';
import FilterBar from './FilterBar';
import UploadModal from './UploadModal';
import './documents.css';

const PAGE_SIZE = 7;

export default function DocumentList() {
  const { isAdmin, isSyndic, isPrestataire, isComptable, user } = useAuth();

  const [documents, setDocuments] = useState([]);
  const [immeubles, setImmeubles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [page, setPage] = useState(1);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadErrors, setUploadErrors] = useState({});
  const [deletingId, setDeletingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  const canUpload = isAdmin || isSyndic || isComptable;
  const canDelete = isAdmin || isComptable;
  const canAccess = !isPrestataire;

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const allDocuments = await fetchAllPages(getDocuments);
      setDocuments(allDocuments);

      if (canUpload) {
        const { data } = await api.get('/immeubles?per_page=100');
        setImmeubles(data.data?.data ?? []);
      } else {
        setImmeubles([]);
      }
    } catch {
      setError('Impossible de charger les documents.');
    } finally {
      setLoading(false);
    }
  }, [canUpload]);

  useEffect(() => {
    if (!canAccess) return;
    loadDocuments();
  }, [canAccess, loadDocuments]);

  const filteredDocuments = useMemo(() => {
    const query = search.trim().toLowerCase();

    return documents.filter((document) => {
      const matchesSearch =
        !query ||
        document.titre?.toLowerCase().includes(query) ||
        document.type?.toLowerCase().includes(query) ||
        document.immeuble?.nom?.toLowerCase().includes(query);
      const normalizedType = normalizeType(document.type);
      const matchesType = !typeFilter || normalizedType === typeFilter;
      const matchesYear = !yearFilter || String(new Date(document.date_upload || document.created_at).getFullYear()) === yearFilter;

      return matchesSearch && matchesType && matchesYear;
    });
  }, [documents, search, typeFilter, yearFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, typeFilter, yearFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredDocuments.length / PAGE_SIZE));
  const pagedDocuments = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredDocuments.slice(start, start + PAGE_SIZE);
  }, [filteredDocuments, page]);

  const stats = useMemo(() => computeStats(documents), [documents]);
  const availableYears = useMemo(() => {
    return [...new Set(documents.map((document) => String(new Date(document.date_upload || document.created_at).getFullYear())))]
      .filter(Boolean)
      .sort((a, b) => Number(b) - Number(a));
  }, [documents]);

  if (!canAccess) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleExport = () => {
    const header = ['Titre', 'Type', 'Taille', 'Ajoute par', 'Date'];
    const lines = filteredDocuments.map((document) => [
      document.titre,
      document.type,
      formatFileSize(document.file_size),
      document.uploaded_by || fallbackUploaderLabel(document, user, isComptable),
      document.date_upload || document.created_at,
    ]);
    const csv = [header, ...lines]
      .map((line) => line.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'documents.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleUpload = async (form) => {
    setSaving(true);
    setUploadErrors({});

    const payload = new FormData();
    payload.append('titre', form.titre);
    payload.append('type', form.type);
    payload.append('id_immeuble', form.id_immeuble);
    if (form.description) payload.append('description', form.description);
    payload.append('fichier', form.fichier);

    try {
      await createDocument(payload);
      setUploadOpen(false);
      setUploadErrors({});
      await loadDocuments();
    } catch (err) {
      setUploadErrors(mapErrors(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (documentId) => {
    if (!window.confirm('Supprimer ce document ?')) return;

    setDeletingId(documentId);
    try {
      await deleteDocument(documentId);
      await loadDocuments();
    } catch {
      setError('Erreur lors de la suppression du document.');
    } finally {
      setDeletingId(null);
    }
  };

  const streamDocument = async (documentItem, { download }) => {
    const response = await downloadDocument(documentItem.id_document);
    console.log('Document response headers:', response.headers);
    console.log('Document response blob:', response);
    const blob = new Blob([response.data], { type: response.headers['content-type'] || 'application/pdf' });
    const url = window.URL.createObjectURL(blob);

    if (download) {
      const link = document.createElement('a');
      const fallbackName = documentItem.fichier?.split('/').pop() || `${documentItem.titre || 'document'}.pdf`;
      const contentDisposition = response.headers['content-disposition'];
      const matched = contentDisposition?.match(/filename="?([^"]+)"?/i);
      link.href = url;
      link.setAttribute('download', matched?.[1] || fallbackName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      window.open(url, '_blank');
    }

    window.URL.revokeObjectURL(url);
  };

  const handleDownload = async (documentItem) => {
    setDownloadingId(documentItem.id_document);
    try {
      await streamDocument(documentItem, { download: true });
    } catch {
      setError('Erreur lors du téléchargement du document.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handlePreview = async (documentItem) => {
    setDownloadingId(documentItem.id_document);
    try {
      await streamDocument(documentItem, { download: false });
    } catch {
      setError('Erreur lors de l\'aperçu du document.');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="documents-page">
      <div className="mn">
        <div className="ph">
          <div>
            <div className="ph-ttl">Gestion documentaire</div>
            <div className="ph-sub">Stockage et accès aux documents de la copropriété</div>
          </div>
          <div className="ph-actions">
            <button className="btn-ghost" type="button" onClick={handleExport}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
              Exporter la liste
            </button>
            {canUpload ? (
              <button className="btn-primary" type="button" onClick={() => setUploadOpen(true)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
                Importer un PDF
              </button>
            ) : null}
          </div>
        </div>

        {error ? <div className="documents-alert">{error}</div> : null}

        <div className="stats">
          <StatCard tone="bl" value={stats.total} label="Total documents" icon="file" />
          <StatCard tone="gr" value={stats.recent} label="Ajoutés ce mois" icon="line" />
          <StatCard tone="pu" value={stats.downloadable} label="Téléchargeables" icon="download" />
          <StatCard tone="re" value={stats.categories} label="Catégories" icon="folder" />
        </div>

        {canUpload ? (
          <button className="upload-zone" type="button" onClick={() => setUploadOpen(true)}>
            <div className="uz-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg></div>
            <div className="uz-text">
              <div className="uz-title">Glisser-déposer vos fichiers ici</div>
              <div className="uz-sub">ou <span>parcourir votre ordinateur</span> — PDF uniquement, max 20 Mo par fichier</div>
            </div>
            <div className="uz-badge">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
              PDF uniquement
            </div>
          </button>
        ) : null}

        <div className="tcard">
          <FilterBar
            search={search}
            typeFilter={typeFilter}
            yearFilter={yearFilter}
            totalCount={filteredDocuments.length}
            years={availableYears}
            onSearchChange={setSearch}
            onTypeChange={setTypeFilter}
            onYearChange={setYearFilter}
          />

          <DocumentsTable
            documents={pagedDocuments}
            loading={loading}
            deletingId={deletingId}
            downloadingId={downloadingId}
            startIndex={(page - 1) * PAGE_SIZE}
            canDelete={canDelete}
            currentUser={user}
            isComptable={isComptable}
            onDelete={handleDelete}
            onDownload={handleDownload}
            onPreview={handlePreview}
          />

          <div className="pg-row">
            <div className="pg-info">
              {`Affichage ${filteredDocuments.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, filteredDocuments.length)} sur ${filteredDocuments.length} documents`}
            </div>
            <div className="pg-btns">
              <button className="pb" type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="15 18 9 12 15 6" /></svg>
              </button>
              {buildPages(page, totalPages).map((entry) => (
                <button
                  key={entry}
                  className={`pb ${entry === page ? 'on' : ''}`}
                  type="button"
                  onClick={() => setPage(entry)}
                >
                  {entry}
                </button>
              ))}
              <button className="pb" type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 18 15 12 9 6" /></svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      <UploadModal
        open={uploadOpen}
        immeubles={immeubles}
        isComptable={isComptable}
        loading={saving}
        errors={uploadErrors}
        onClose={() => {
          if (saving) return;
          setUploadOpen(false);
          setUploadErrors({});
        }}
        onSubmit={handleUpload}
      />
    </div>
  );
}

function StatCard({ tone, value, label, icon }) {
  const icons = {
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></>,
    line: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /></>,
    download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>,
    folder: <><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" /></>,
  };

  return (
    <div className="sc">
      <div className={`sc-icon i-${tone}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{icons[icon]}</svg>
      </div>
      <div><div className="sc-num">{value}</div><div className="sc-lbl">{label}</div></div>
    </div>
  );
}

async function fetchAllPages(fetcher, perPage = 100) {
  const first = await fetcher(1, perPage);
  const payload = first.data.data;
  const firstPageItems = payload?.data ?? [];
  const lastPage = payload?.last_page ?? 1;

  if (lastPage <= 1) return firstPageItems;

  const rest = await Promise.all(
    Array.from({ length: lastPage - 1 }, (_, index) => fetcher(index + 2, perPage))
  );

  return firstPageItems.concat(rest.flatMap((response) => response.data.data?.data ?? []));
}

function computeStats(documents) {
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  return {
    total: documents.length,
    recent: documents.filter((document) => {
      const date = new Date(document.date_upload || document.created_at);
      return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
    }).length,
    downloadable: documents.filter((document) => Boolean(document.file_url || document.fichier)).length,
    categories: new Set(documents.map((document) => normalizeType(document.type))).size,
  };
}

function normalizeType(type) {
  const value = String(type || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (value.includes('regl')) return 'reglement';
  if (value.includes('pv')) return 'pv';
  if (value.includes('assemblee') || value === 'ag') return 'assemblee';
  if (value.includes('fin') || value.includes('facture') || value.includes('paiement')) return 'finances';
  if (value.includes('maint')) return 'maintenance';
  if (value.includes('assur')) return 'assurance';
  return 'autre';
}

function buildPages(currentPage, totalPages) {
  const pages = new Set([1, currentPage - 1, currentPage, currentPage + 1, totalPages]);
  return Array.from(pages).filter((entry) => entry >= 1 && entry <= totalPages).sort((a, b) => a - b);
}

function fallbackUploaderLabel(document, user, isComptable) {
  if (document.uploaded_by) return document.uploaded_by;
  if (isComptable) return 'Service comptable';
  return document.immeuble?.nom ? `Gestion ${document.immeuble.nom}` : user?.name || 'Système';
}

function formatFileSize(bytes) {
  if (!bytes) return '—';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${bytes} o`;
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
