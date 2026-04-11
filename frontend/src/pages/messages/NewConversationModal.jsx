import { useEffect, useState } from 'react';
import { getUsers, sendMessage } from '../../services/messageService';

export default function NewConversationModal({ currentUserId, open, onClose, onCreated }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [receiverId, setReceiverId] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;

    let active = true;
    setLoading(true);
    setError('');

    getUsers()
      .then(({ data }) => {
        if (!active) return;
        setUsers((data.data?.data ?? []).filter((user) => user.id !== currentUserId));
      })
      .catch(() => {
        if (!active) return;
        setUsers([]);
        setError('Impossible de charger les destinataires.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [currentUserId, open]);

  if (!open) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!receiverId) {
      setError('Selectionnez un destinataire.');
      return;
    }
    if (!message.trim()) {
      setError('Le message ne peut pas etre vide.');
      return;
    }

    setSending(true);
    setError('');

    try {
      const { data } = await sendMessage({
        contenu: message.trim(),
        id_utilisateur_receiver: Number(receiverId),
      });

      onCreated(data.data);
      setReceiverId('');
      setMessage('');
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible d\'envoyer le message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mi-modal-overlay">
      <div className="mi-modal">
        <div className="mi-modal-header">
          <h3>Nouveau message</h3>
          <button type="button" onClick={onClose} aria-label="Fermer">×</button>
        </div>

        {error && <div className="mi-error-banner">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="mi-form-group">
            <label>Destinataire</label>
            <select value={receiverId} onChange={(event) => setReceiverId(event.target.value)} disabled={loading || sending}>
              <option value="">{loading ? 'Chargement...' : 'Selectionner un utilisateur'}</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} - {user.email}
                </option>
              ))}
            </select>
          </div>

          <div className="mi-form-group">
            <label>Message</label>
            <textarea
              rows={4}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Ecrire votre message..."
              disabled={sending}
            />
          </div>

          <div className="mi-modal-actions">
            <button className="mi-modal-cancel" type="button" onClick={onClose} disabled={sending}>
              Annuler
            </button>
            <button className="mi-modal-submit" type="submit" disabled={sending}>
              {sending ? 'Envoi...' : 'Envoyer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
