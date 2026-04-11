import { formatConversationTime } from './messageHelpers';

export default function ConversationList({ channel, loading }) {
  return (
    <section className="mi-conv-panel">
      <div className="mi-cp-hd">
        <div className="mi-cp-title-row">
          <span className="mi-cp-title">Messages</span>
        </div>
      </div>

      <div className="mi-conv-list">
        {loading ? (
          Array.from({ length: 3 }).map((_, index) => (
            <div className="mi-conv-skeleton" key={index}>
              <div className="mi-sk-avatar" />
              <div className="mi-sk-main">
                <div className="mi-sk-line short" />
                <div className="mi-sk-line" />
              </div>
            </div>
          ))
        ) : (
          <div className="mi-conv-item active mi-channel-card">
            <div className="mi-conv-avatar" style={{ background: '#E6F1FB', color: '#185FA5' }}>
              CG
            </div>
            <div className="mi-conv-main">
              <div className="mi-conv-row1">
                <span className="mi-conv-name">{channel.title}</span>
                <span className="mi-conv-time">{formatConversationTime(channel.lastMessage?.date_message)}</span>
              </div>
              <div className="mi-conv-role">{channel.subtitle}</div>
              <div className="mi-conv-preview-row">
                <span className="mi-conv-preview">
                  {channel.lastMessage?.contenu || 'Commencez la discussion commune.'}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
