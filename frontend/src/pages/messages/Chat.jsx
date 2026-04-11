import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  getAllMessages,
  getMessage,
  sendMessage,
  updateMessage,
  deleteMessage,
} from '../../services/messageService';
import { useAuth } from '../../context/AuthContext';
import { Avatar } from './ConversationList';

const POLL_INTERVAL = 5000; // ms

export default function Chat() {
  const { userId }     = useParams();
  const otherId        = Number(userId);
  const { user }       = useAuth();
  const navigate       = useNavigate();
  const bottomRef      = useRef(null);
  const inputRef       = useRef(null);
  const pollRef        = useRef(null);

  const [messages, setMessages]   = useState([]);   // sorted oldest → newest
  const [otherUser, setOtherUser] = useState(null);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const [text, setText]           = useState('');
  const [sending, setSending]     = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText]   = useState('');
  const [hoveredId, setHoveredId] = useState(null);

  // ── Load & filter messages for this conversation ──
  const loadThread = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const all = await getAllMessages();

      // Keep only messages between me and otherId
      const thread = all
        .filter(
          (m) =>
            (m.id_utilisateur_sender === user.id && m.id_utilisateur_receiver === otherId) ||
            (m.id_utilisateur_sender === otherId && m.id_utilisateur_receiver === user.id)
        )
        .reverse(); // API is newest-first → reverse to oldest-first for chat display

      setMessages(thread);

      // Derive the other user's info from the first message that has it
      if (!otherUser && thread.length > 0) {
        const sample = thread.find(
          (m) => m.id_utilisateur_sender === otherId || m.id_utilisateur_receiver === otherId
        );
        if (sample) {
          setOtherUser(
            sample.id_utilisateur_sender === otherId ? sample.sender : sample.receiver
          );
        }
      }

      // Mark unread received messages as read (silently)
      const unread = thread.filter(
        (m) => !m.lu && m.id_utilisateur_receiver === user.id
      );
      if (unread.length > 0) {
        Promise.all(unread.map((m) => getMessage(m.id_message))).catch(() => {});
      }
    } catch {
      if (!silent) setError('Impossible de charger la conversation.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [user.id, otherId, otherUser]);

  // Initial load + start polling
  useEffect(() => {
    loadThread();
    pollRef.current = setInterval(() => loadThread(true), POLL_INTERVAL);
    return () => clearInterval(pollRef.current);
  }, [otherId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Scroll to bottom whenever messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ── Send ──
  const handleSend = async () => {
    const content = text.trim();
    if (!content || sending) return;

    setSending(true);
    const optimistic = {
      id_message: `tmp-${Date.now()}`,
      contenu: content,
      date_message: new Date().toISOString(),
      lu: false,
      id_utilisateur_sender: user.id,
      id_utilisateur_receiver: otherId,
      sender: user,
      receiver: otherUser,
    };
    setMessages((prev) => [...prev, optimistic]);
    setText('');

    try {
      await sendMessage({ contenu: content, id_utilisateur_receiver: otherId });
      await loadThread(true); // refresh to get real IDs
    } catch {
      // Roll back the optimistic message
      setMessages((prev) => prev.filter((m) => m.id_message !== optimistic.id_message));
      setText(content);
      setError('Échec de l\'envoi. Réessayez.');
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // ── Edit ──
  const startEdit = (msg) => {
    setEditingId(msg.id_message);
    setEditText(msg.contenu);
  };

  const confirmEdit = async (id) => {
    if (!editText.trim()) return;
    try {
      await updateMessage(id, { contenu: editText });
      setMessages((prev) =>
        prev.map((m) => (m.id_message === id ? { ...m, contenu: editText } : m))
      );
    } catch {
      setError('Impossible de modifier le message.');
    } finally {
      setEditingId(null);
    }
  };

  // ── Delete ──
  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer ce message ?')) return;
    try {
      await deleteMessage(id);
      setMessages((prev) => prev.filter((m) => m.id_message !== id));
    } catch {
      setError('Impossible de supprimer ce message.');
    }
  };

  // ── Group messages by date ──
  const grouped = groupByDate(messages);

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
      <div style={{ width: 36, height: 36, border: '4px solid #e5e7eb', borderTopColor: '#2d6a9f', borderRadius: '50%', animation: 'spin .7s linear infinite' }} />
    </div>
  );

  return (
    <div style={s.page}>
      {/* ── Top bar ── */}
      <div style={s.topBar}>
        <button style={s.backBtn} onClick={() => navigate('/messages')}>←</button>
        <Avatar name={otherUser?.name} userId={otherId} size={38} />
        <div style={s.topInfo}>
          <span style={s.topName}>{otherUser?.name ?? `Utilisateur #${otherId}`}</span>
          {otherUser?.email && <span style={s.topEmail}>{otherUser.email}</span>}
        </div>
      </div>

      {error && (
        <div style={s.alertError}>
          {error}
          <button style={s.alertClose} onClick={() => setError('')}>✕</button>
        </div>
      )}

      {/* ── Messages area ── */}
      <div style={s.msgArea}>
        {messages.length === 0 ? (
          <div style={s.emptyChat}>
            <Avatar name={otherUser?.name} userId={otherId} size={64} />
            <p style={s.emptyChatName}>{otherUser?.name ?? `Utilisateur #${otherId}`}</p>
            <p style={s.emptyChatHint}>Démarrez la conversation en envoyant un message.</p>
          </div>
        ) : (
          grouped.map(({ date, msgs }) => (
            <div key={date}>
              <div style={s.dateSep}><span style={s.dateLabel}>{date}</span></div>
              {msgs.map((msg) => {
                const isMine = msg.id_utilisateur_sender === user.id;
                const isTemp = String(msg.id_message).startsWith('tmp-');
                return (
                  <MessageBubble
                    key={msg.id_message}
                    msg={msg}
                    isMine={isMine}
                    isTemp={isTemp}
                    isEditing={editingId === msg.id_message}
                    editText={editText}
                    onEditChange={setEditText}
                    onEditConfirm={() => confirmEdit(msg.id_message)}
                    onEditCancel={() => setEditingId(null)}
                    onStartEdit={() => startEdit(msg)}
                    onDelete={() => handleDelete(msg.id_message)}
                    hovered={hoveredId === msg.id_message}
                    onMouseEnter={() => setHoveredId(msg.id_message)}
                    onMouseLeave={() => setHoveredId(null)}
                  />
                );
              })}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* ── Input bar ── */}
      <div style={s.inputBar}>
        <textarea
          ref={inputRef}
          style={s.textarea}
          rows={1}
          placeholder="Écrire un message... (Entrée pour envoyer, Maj+Entrée pour sauter une ligne)"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button
          style={{ ...s.sendBtn, opacity: (!text.trim() || sending) ? 0.5 : 1 }}
          onClick={handleSend}
          disabled={!text.trim() || sending}
          title="Envoyer"
        >
          {sending ? <span style={s.spinner16} /> : '➤'}
        </button>
      </div>
    </div>
  );
}

/* ── Message bubble ── */
function MessageBubble({
  msg, isMine, isTemp,
  isEditing, editText, onEditChange, onEditConfirm, onEditCancel,
  onStartEdit, onDelete,
  hovered, onMouseEnter, onMouseLeave,
}) {
  return (
    <div
      style={{ ...s.msgRow, justifyContent: isMine ? 'flex-end' : 'flex-start' }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {!isMine && <Avatar name={msg.sender?.name} userId={msg.id_utilisateur_sender} size={30} />}

      <div style={{ maxWidth: '68%' }}>
        {isEditing ? (
          <div style={s.editWrap}>
            <textarea
              style={s.editInput}
              value={editText}
              onChange={(e) => onEditChange(e.target.value)}
              rows={2}
              autoFocus
            />
            <div style={s.editActions}>
              <button style={s.editConfirm} onClick={onEditConfirm}>Enregistrer</button>
              <button style={s.editCancel}  onClick={onEditCancel}>Annuler</button>
            </div>
          </div>
        ) : (
          <div
            style={{
              ...s.bubble,
              ...(isMine ? s.bubbleMine : s.bubbleTheirs),
              opacity: isTemp ? 0.6 : 1,
            }}
          >
            <p style={s.bubbleText}>{msg.contenu}</p>
            <div style={s.bubbleMeta}>
              <span style={s.bubbleTime}>{formatTime(msg.date_message)}</span>
              {isMine && (
                <span style={{ ...s.readMark, color: msg.lu ? '#86efac' : 'rgba(255,255,255,.5)' }}>
                  {msg.lu ? '✓✓' : '✓'}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Action buttons (hover) */}
        {!isEditing && !isTemp && hovered && isMine && (
          <div style={{ ...s.msgActions, justifyContent: 'flex-end' }}>
            <button style={s.actionBtn} onClick={onStartEdit} title="Modifier">✏️</button>
            <button style={s.actionBtn} onClick={onDelete}    title="Supprimer">🗑️</button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Helpers ── */
function groupByDate(messages) {
  const groups = [];
  let currentDate = null;

  messages.forEach((msg) => {
    const label = formatDateLabel(msg.date_message);
    if (label !== currentDate) {
      currentDate = label;
      groups.push({ date: label, msgs: [] });
    }
    groups[groups.length - 1].msgs.push(msg);
  });

  return groups;
}

function formatDateLabel(dateStr) {
  const d = new Date(dateStr);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString())     return 'Aujourd\'hui';
  if (d.toDateString() === yesterday.toDateString()) return 'Hier';
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

function formatTime(dateStr) {
  return new Date(dateStr).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

/* ── Styles ── */
const s = {
  page:        { display: 'flex', flexDirection: 'column', height: '100vh', maxWidth: 760, margin: '0 auto', fontFamily: "'Segoe UI', system-ui, sans-serif", background: '#fff' },
  topBar:      { display: 'flex', alignItems: 'center', gap: 12, padding: '14px 20px', borderBottom: '1px solid #e5e7eb', background: '#fff', flexShrink: 0 },
  backBtn:     { background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#374151', padding: '4px 8px', borderRadius: 6 },
  topInfo:     { display: 'flex', flexDirection: 'column' },
  topName:     { fontWeight: 700, fontSize: 16, color: '#111827' },
  topEmail:    { fontSize: 12, color: '#9ca3af' },
  alertError:  { display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fef2f2', borderBottom: '1px solid #fecaca', color: '#dc2626', padding: '8px 16px', fontSize: 13 },
  alertClose:  { background: 'none', border: 'none', cursor: 'pointer', color: '#dc2626', fontSize: 14 },
  msgArea:     { flex: 1, overflowY: 'auto', padding: '20px 20px 8px', display: 'flex', flexDirection: 'column', gap: 2, background: '#f9fafb' },
  emptyChat:   { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, paddingTop: 60 },
  emptyChatName:{ margin: 0, fontWeight: 700, fontSize: 18, color: '#111827' },
  emptyChatHint:{ margin: 0, color: '#9ca3af', fontSize: 14 },
  dateSep:     { textAlign: 'center', margin: '16px 0 8px', position: 'relative' },
  dateLabel:   { background: '#e5e7eb', color: '#6b7280', fontSize: 12, padding: '3px 12px', borderRadius: 12, fontWeight: 500 },
  msgRow:      { display: 'flex', alignItems: 'flex-end', gap: 8, marginBottom: 4 },
  bubble:      { borderRadius: 18, padding: '10px 14px', wordBreak: 'break-word' },
  bubbleMine:  { background: 'linear-gradient(135deg,#1e3a5f,#2d6a9f)', color: '#fff', borderBottomRightRadius: 4 },
  bubbleTheirs:{ background: '#fff', color: '#111827', border: '1px solid #e5e7eb', borderBottomLeftRadius: 4 },
  bubbleText:  { margin: 0, fontSize: 14, lineHeight: 1.5, whiteSpace: 'pre-wrap' },
  bubbleMeta:  { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 4 },
  bubbleTime:  { fontSize: 11, opacity: 0.7 },
  readMark:    { fontSize: 12, fontWeight: 700 },
  msgActions:  { display: 'flex', gap: 4, marginTop: 4 },
  actionBtn:   { background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, padding: '2px 4px', borderRadius: 4, opacity: 0.7 },
  editWrap:    { background: '#fff', border: '1.5px solid #2d6a9f', borderRadius: 12, padding: 10 },
  editInput:   { width: '100%', border: 'none', outline: 'none', fontSize: 14, resize: 'vertical', fontFamily: 'inherit', boxSizing: 'border-box' },
  editActions: { display: 'flex', gap: 8, marginTop: 6, justifyContent: 'flex-end' },
  editConfirm: { background: '#2d6a9f', color: '#fff', border: 'none', borderRadius: 6, padding: '4px 12px', fontSize: 12, cursor: 'pointer', fontWeight: 600 },
  editCancel:  { background: '#f3f4f6', color: '#374151', border: 'none', borderRadius: 6, padding: '4px 12px', fontSize: 12, cursor: 'pointer' },
  inputBar:    { display: 'flex', gap: 10, padding: '12px 16px', borderTop: '1px solid #e5e7eb', background: '#fff', alignItems: 'flex-end', flexShrink: 0 },
  textarea:    { flex: 1, padding: '10px 14px', border: '1.5px solid #e5e7eb', borderRadius: 20, fontSize: 14, outline: 'none', resize: 'none', fontFamily: 'inherit', maxHeight: 120, overflowY: 'auto', lineHeight: 1.5 },
  sendBtn:     { width: 42, height: 42, background: 'linear-gradient(135deg,#1e3a5f,#2d6a9f)', color: '#fff', border: 'none', borderRadius: '50%', fontSize: 16, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  spinner16:   { width: 16, height: 16, border: '2px solid rgba(255,255,255,.4)', borderTopColor: '#fff', borderRadius: '50%', display: 'inline-block', animation: 'spin .6s linear infinite' },
};
