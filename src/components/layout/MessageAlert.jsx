import React, { useEffect, useState } from "react";
import { MessageCircle, X } from "lucide-react";
import { BOT_NAME, conversationsForUser, isUnread, lastMessageOf } from "../../domain/messaging";

/* Pops a dismissible toast when a new message lands, so people notice a reply
   without having to sit on the Messages tab. Only ever announces conversations
   the viewer is permitted to see, and stays quiet while they're already
   reading their messages. */
export function MessageAlert({ data, user, onOpen, active }) {
  const [toast, setToast] = useState(null);
  const seenRef = React.useRef(null);

  useEffect(() => {
    if (!data || !user) return;
    // Newest unread message across the conversations this user may see.
    let newest = null;
    conversationsForUser(data, user).forEach((c) => {
      if (!isUnread(data, c, user)) return;
      const last = lastMessageOf(data, c.id);
      if (last && (!newest || last.createdAt > newest.msg.createdAt)) newest = { msg: last, convo: c };
    });

    // First render just records the baseline — don't shout about history.
    if (seenRef.current === null) {
      seenRef.current = newest ? newest.msg.id : "";
      return;
    }
    if (!newest) return;
    if (newest.msg.id === seenRef.current) return;
    seenRef.current = newest.msg.id;
    if (active) return; // they're already looking at Messages

    const sender = newest.msg.senderRole === "bot"
      ? BOT_NAME
      : (data.users.find((u) => u.id === newest.msg.senderId)?.name || "Someone");
    setToast({ id: newest.msg.id, sender, subject: newest.convo.subject, text: newest.msg.text });
  }, [data, user, active]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!toast) return null;
  return (
    <div className="sm-toast" role="status">
      <button className="sm-toast-body" onClick={() => { setToast(null); onOpen(); }}>
        <span className="sm-toast-icon"><MessageCircle size={16} /></span>
        <span className="sm-toast-text">
          <strong>{toast.sender}</strong>
          <span className="sm-subtle"> · {toast.subject}</span>
          <span className="sm-toast-preview">{toast.text}</span>
        </span>
      </button>
      <button className="sm-icon-btn" onClick={() => setToast(null)} title="Dismiss"><X size={15} /></button>
    </div>
  );
}
