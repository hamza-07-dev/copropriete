import api from './api';

export const getMessages   = (page = 1) => api.get(`/messages?page=${page}`);
export const getMessage    = (id)       => api.get(`/messages/${id}`);   // also marks as read
export const sendMessage   = (payload)  => api.post('/messages', payload);
export const updateMessage = (id, data) => api.put(`/messages/${id}`, data);
export const deleteMessage = (id)       => api.delete(`/messages/${id}`);

// Fetch all messages across all pages (used for building conversation threads)
export async function getAllMessages() {
  const first = await getMessages(1);
  const { data: paginated } = first.data;
  let all = [...paginated.data];

  const total = paginated.last_page;
  if (total > 1) {
    const rest = await Promise.all(
      Array.from({ length: total - 1 }, (_, i) => getMessages(i + 2))
    );
    rest.forEach(({ data }) => all.push(...data.data.data));
  }
  return all;
}

// Group a flat message list into per-user conversations
export function groupConversations(messages, myId) {
  const map = {};

  messages.forEach((msg) => {
    const isMine   = msg.id_utilisateur_sender === myId;
    const otherId  = isMine ? msg.id_utilisateur_receiver : msg.id_utilisateur_sender;
    const otherUser = isMine ? msg.receiver : msg.sender;

    if (!map[otherId]) {
      map[otherId] = { userId: otherId, user: otherUser, messages: [], unread: 0 };
    }
    map[otherId].messages.push(msg);
    if (!msg.lu && msg.id_utilisateur_receiver === myId) {
      map[otherId].unread++;
    }
  });

  return Object.values(map)
    .map((conv) => ({
      ...conv,
      // messages come sorted newest→oldest; last message is index 0
      lastMessage: conv.messages[0],
    }))
    .sort((a, b) => new Date(b.lastMessage.date_message) - new Date(a.lastMessage.date_message));
}

// Users list (admin/syndic only)
export const getUsers = () => api.get('/users');
