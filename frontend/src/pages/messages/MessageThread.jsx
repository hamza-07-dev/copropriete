import { useEffect, useRef } from 'react';
import MessageBubble from './MessageBubble';
import MessageComposer from './MessageComposer';
import { groupMessagesByDate } from './messageHelpers';

export default function MessageThread({
  channel,
  messages,
  currentUser,
  loading,
  composerValue,
  sending,
  onComposerChange,
  onSend,
}) {
  const bottomRef = useRef(null);
  const groupedMessages = groupMessagesByDate(messages);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <section className="mi-chat-area">
      <div className="mi-chat-hd">
        <div className="mi-ch-av" style={{ background: '#E6F1FB', color: '#185FA5' }}>CG</div>
        <div className="mi-ch-info">
          <div className="mi-ch-name">{channel.title}</div>
          <div className="mi-ch-status">{channel.subtitle}</div>
        </div>
        <div className="mi-ch-actions">
          <button className="mi-ch-btn" type="button" aria-label="Rechercher">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          </button>
          <button className="mi-ch-btn" type="button" aria-label="Options">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="1" />
              <circle cx="19" cy="12" r="1" />
              <circle cx="5" cy="12" r="1" />
            </svg>
          </button>
        </div>
      </div>

      <div className="mi-chat-body">
        {loading ? (
          Array.from({ length: 5 }).map((_, index) => (
            <div className={`mi-thread-skeleton ${index % 2 ? 'mine' : ''}`} key={index}>
              <div className="mi-thread-sk-bubble" />
            </div>
          ))
        ) : messages.length ? (
          groupedMessages.map((group) => (
            <div key={group.label}>
              <div className="mi-date-sep">
                <div className="mi-ds-line" />
                <span className="mi-ds-lbl">{group.label}</span>
                <div className="mi-ds-line" />
              </div>

              {group.items.map((message, index) => {
                const previous = group.items[index - 1];
                const showAvatar = !previous || previous.id_utilisateur_sender !== message.id_utilisateur_sender;

                return (
                  <MessageBubble
                    key={message.id_message}
                    message={message}
                    currentUserId={currentUser.id}
                    showAvatar={showAvatar}
                    showSender={showAvatar}
                  />
                );
              })}
            </div>
          ))
        ) : (
          <div className="mi-thread-empty">
            <div className="mi-thread-empty-title">Aucun message</div>
            <div className="mi-thread-empty-subtitle">Envoyez le premier message dans le canal general.</div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <MessageComposer
        value={composerValue}
        sending={sending}
        disabled={loading}
        onChange={onComposerChange}
        onSend={onSend}
      />
    </section>
  );
}
