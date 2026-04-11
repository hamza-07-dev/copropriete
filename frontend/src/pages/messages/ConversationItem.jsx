import { formatConversationTime, getAvatarStyle, getInitials } from './messageHelpers';

export default function ConversationItem({ conversation, active, onClick }) {
  const avatarStyle = getAvatarStyle(conversation.userId);
  const participantName = conversation.participant?.name || `Utilisateur #${conversation.userId}`;
  const roleLabel = conversation.participant?.role?.nom_role || conversation.participant?.role || '';

  return (
    <button
      className={`mi-conv-item${active ? ' active' : ''}`}
      type="button"
      onClick={onClick}
    >
      <div className="mi-conv-avatar" style={avatarStyle}>
        {getInitials(participantName)}
      </div>
      <div className="mi-conv-main">
        <div className="mi-conv-row1">
          <span className="mi-conv-name">{participantName}</span>
          <span className="mi-conv-time">{formatConversationTime(conversation.lastMessage?.date_message)}</span>
        </div>
        {roleLabel && <div className="mi-conv-role">{roleLabel}</div>}
        <div className="mi-conv-preview-row">
          <span className="mi-conv-preview">{conversation.lastMessage?.contenu || 'Aucun message'}</span>
          {conversation.unreadCount > 0 && <span className="mi-conv-unread">{conversation.unreadCount}</span>}
        </div>
      </div>
    </button>
  );
}
