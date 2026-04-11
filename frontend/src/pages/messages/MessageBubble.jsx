import { formatTime, getAvatarStyle, getInitials, getUserRoleLabel } from './messageHelpers';

export default function MessageBubble({ message, currentUserId, showAvatar, showSender }) {
  const isMine = message.id_utilisateur_sender === currentUserId;
  const sender = message.sender;
  const avatarStyle = getAvatarStyle(message.id_utilisateur_sender);
  const roleLabel = getUserRoleLabel(sender);

  return (
    <div className="mi-msg-group">
      {showSender && (
        <div className={`mi-msg-sender${isMine ? ' mine' : ''}`}>
          <span className="mi-msg-sender-name">{isMine ? `${sender?.name || 'Vous'} (Vous)` : sender?.name || 'Utilisateur'}</span>
          {roleLabel && <span className="mi-msg-sender-role">{roleLabel}</span>}
        </div>
      )}
      <div className={`mi-msg-row${isMine ? ' mine' : ''}`}>
        <div className={`mi-msg-avatar${showAvatar ? '' : ' hidden'}`} style={avatarStyle}>
          {getInitials(sender?.name)}
        </div>

        <div>
          <div className={`mi-bubble ${isMine ? 'mine' : 'them'}`}>
            <span className="mi-bubble-content">{message.contenu}</span>
          </div>
          <div className={`mi-bubble-meta${isMine ? ' mine' : ''}`}>
            <span className={`mi-bm-time ${isMine ? 'mine' : 'them'}`}>{formatTime(message.date_message)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
