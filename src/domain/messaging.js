export const CONVO_STATUS_META = {
  bot: { label: "School Assistant", color: "var(--gold)" },
  admin: { label: "With Admin", color: "var(--navy)" },
  teacher: { label: "With Teacher", color: "var(--sage)" },
  staff: { label: "Staff Chat", color: "var(--rust)" },
  closed: { label: "Closed", color: "var(--ink-soft)" },
};

export const BOT_SENDER_ID = "bot-assistant";

export const BOT_NAME = "School Assistant";

/* ---------------- Unread tracking ----------------
   Read state lives in its own `reads` map ("convId|userId" -> ISO timestamp)
   rather than on the conversation, so marking something read doesn't churn the
   conversation record or spam the manager's audit log. */
export const readKey = (convoId, userId) => `${convoId}|${userId}`;

/* Which conversations a given user is allowed to see. Shared by the nav badge
   and the Messages list so the alert count can never leak a chat the user
   isn't permitted to open. */
export function conversationsForUser(data, user) {
  return (data.conversations || []).filter((c) => {
    if (user.role === "admin") return true;
    if (user.role === "parent") return (c.kind || "parent") === "parent" && c.parentId === user.id;
    if (user.role === "teacher") return c.teacherId === user.id;
    return false;
  });
}

export function lastMessageOf(data, convoId) {
  let last = null;
  (data.messages || []).forEach((m) => {
    if (m.conversationId !== convoId) return;
    if (!last || m.createdAt > last.createdAt) last = m;
  });
  return last;
}

/* A conversation is unread when its newest message came from someone else and
   arrived after the last time this user opened it. */
export function isUnread(data, convo, user) {
  if (convo.status === "closed") return false;
  const last = lastMessageOf(data, convo.id);
  if (!last) return false;
  if (last.senderId === user.id) return false;
  if (last.senderRole === "system") return false;
  const seenAt = (data.reads || {})[readKey(convo.id, user.id)];
  return !seenAt || last.createdAt > seenAt;
}

export function unreadCountFor(data, user) {
  if (!data || !user) return 0;
  return conversationsForUser(data, user).filter((c) => isUnread(data, c, user)).length;
}
