import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getAllMessages, sendMessage } from '../../services/messageService';
import ConversationList from './ConversationList';
import MessageThread from './MessageThread';
import { buildGlobalConversation, buildGlobalThread } from './messageHelpers';
import './messages.css';

export default function InternalMessagingPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [composerValue, setComposerValue] = useState('');

  const channel = useMemo(() => buildGlobalConversation(messages), [messages]);
  const threadMessages = useMemo(() => buildGlobalThread(messages), [messages]);

  const loadMessages = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoadingList(true);
      setLoadingThread(true);
    }
    setError('');

    try {
      const allMessages = await getAllMessages();
      setMessages(allMessages);
    } catch {
      setError('Impossible de charger les messages.');
    } finally {
      if (!silent) {
        setLoadingList(false);
        setLoadingThread(false);
      }
    }
  }, []);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      loadMessages({ silent: true });
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [loadMessages]);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const handleSend = async () => {
    if (!composerValue.trim() || sending) return;

    setSending(true);
    setError('');

    try {
      await sendMessage({
        contenu: composerValue.trim(),
      });

      setComposerValue('');
      await loadMessages({ silent: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible d\'envoyer le message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mi-page">
      {error && <div className="mi-error-banner">{error}</div>}

      <div className="mi-root">
        <ConversationList channel={channel} loading={loadingList} />

        <MessageThread
          channel={channel}
          messages={threadMessages}
          currentUser={user}
          loading={loadingThread}
          composerValue={composerValue}
          sending={sending}
          onComposerChange={setComposerValue}
          onSend={handleSend}
        />
      </div>
    </div>
  );
}
