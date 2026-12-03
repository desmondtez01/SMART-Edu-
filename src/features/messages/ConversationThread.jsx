import React, { useEffect, useState } from "react";
import { ArrowLeft, ArrowRightLeft, CircleDot, Send, ShieldCheck, Sparkles, X } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { BOT_NAME, CONVO_STATUS_META } from "../../domain/messaging";
import { ConnectParentModal } from "./ConnectParentModal";
import { useT } from "../../i18n/LangContext";
import { timeAgo } from "../../lib/dates";

export function ConversationThread({ conversation, messages, data, user, onBack, onSend, onTransfer, onEnd, onEscalate, onSwitchToParent }) {
  const { t } = useT();
  const [text, setText] = useState("");
  const [showTransfer, setShowTransfer] = useState(false);
  const [showConnect, setShowConnect] = useState(false);
  const [teacherPick, setTeacherPick] = useState("");
  const scrollRef = React.useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages.length]);

  const isClosed = conversation.status === "closed";
  const isStaff = (conversation.kind || "parent") === "staff";

  /* Defence in depth: a staff thread must never render for a parent, and a
     parent must never render someone else's thread. The list already filters
     these out — this is a second lock on the same door. */
  if (user.role === "parent" && (isStaff || conversation.parentId !== user.id)) {
    return (
      <Card title="Not available" eyebrow="Messages">
        <EmptyState text="This conversation isn't available on your account." />
        <div className="sm-thread-actions"><button className="sm-btn-ghost" onClick={onBack}><ArrowLeft size={14} /> Back</button></div>
      </Card>
    );
  }
  if (user.role === "teacher" && conversation.teacherId !== user.id) {
    return (
      <Card title="Not available" eyebrow="Messages">
        <EmptyState text="This conversation isn't assigned to you." />
        <div className="sm-thread-actions"><button className="sm-btn-ghost" onClick={onBack}><ArrowLeft size={14} /> Back</button></div>
      </Card>
    );
  }
  // In a staff chat both the office and the teacher can always reply. Parent
  // chats keep the original hand-off rules (only whoever holds the chat).
  const canReply =
    !isClosed &&
    (user.role === "parent" ? !isStaff && conversation.parentId === user.id :
     user.role === "admin" ? (isStaff || conversation.status === "admin") :
     user.role === "teacher" ? conversation.teacherId === user.id && (isStaff || conversation.status === "teacher") : false);

  const parent = data.users.find((u) => u.id === conversation.parentId);
  const teacher = data.users.find((u) => u.id === conversation.teacherId);
  const student = data.students.find((s) => s.id === conversation.studentId);
  const meta = CONVO_STATUS_META[conversation.status] || CONVO_STATUS_META.admin;
  const teachers = data.users.filter((u) => u.role === "teacher");
  const withBot = conversation.status === "bot";

  // Who this thread is with, from the viewer's perspective.
  const headerWho =
    user.role === "admin" ? (isStaff ? (teacher?.name || "Teacher") : (parent?.name || "Parent"))
    : user.role === "teacher" ? (isStaff ? "School office" : (parent?.name || "Parent"))
    : (parent?.name || "Parent");

  const send = () => {
    if (!text.trim()) return;
    onSend(text.trim());
    setText("");
  };

  return (
    <Card
      title={conversation.subject}
      eyebrow={`${headerWho}${student ? ` · ${student.name}` : ""}`}
      right={
        <div className="sm-inline-controls">
          <span className="sm-status-dot" style={{ "--chip": meta.color }}><CircleDot size={10} /> {meta.label}</span>
          <button className="sm-icon-btn" onClick={onBack} title={t("msg.backToList")}><ArrowLeft size={16} /></button>
        </div>
      }
    >
      {withBot && user.role === "parent" && (
        <div className="sm-bot-banner">
          <Sparkles size={14} /> {t("msg.botBanner")}
        </div>
      )}
      <div className="sm-thread" ref={scrollRef}>
        {messages.map((m) => {
          const sender = data.users.find((u) => u.id === m.senderId);
          const mine = m.senderId === user.id;
          if (m.senderRole === "system") {
            return <div key={m.id} className="sm-thread-system">{m.text}</div>;
          }
          const isBot = m.senderRole === "bot";
          return (
            <div key={m.id} className={`sm-bubble-row ${mine ? "is-mine" : ""}`}>
              <div className={`sm-bubble${isBot ? " is-bot" : ""}`}>
                {!mine && <div className="sm-bubble-sender">{isBot ? <><Sparkles size={11} style={{ verticalAlign: "-1px" }} /> {BOT_NAME}</> : (sender?.name || "Unknown")}</div>}
                <div style={{ whiteSpace: "pre-wrap" }}>{m.text}</div>
                <div className="sm-bubble-time">{timeAgo(m.createdAt)}</div>
              </div>
            </div>
          );
        })}
        {messages.length === 0 && <EmptyState text="No messages yet." />}
      </div>

      {isClosed ? (
        <div className="sm-thread-closed"><ShieldCheck size={15} /> {user.role === "parent" ? t("msg.closed") : "This conversation is closed."}</div>
      ) : (
        <div className="sm-thread-compose">
          {canReply ? (
            <>
              <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder={user.role === "parent" ? t("msg.typePlaceholder") : "Type a message…"} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
              <button className="sm-icon-btn sm-send-btn" onClick={send} title={t("action.send")}><Send size={16} /></button>
            </>
          ) : (
            <div className="sm-subtle" style={{ padding: "8px 4px" }}>
              {user.role === "admin" ? "This chat has been transferred to a teacher — you can still end it, but replies now come from them." : "Waiting for the other side to respond."}
            </div>
          )}
        </div>
      )}

      {!isClosed && user.role === "parent" && withBot && (
        <div className="sm-thread-actions">
          <button className="sm-btn-ghost" onClick={onEscalate}><ArrowRightLeft size={14} /> {t("msg.talkToOffice")}</button>
        </div>
      )}

      {!isClosed && (user.role === "admin" || user.role === "teacher") && (
        <div className="sm-thread-actions">
          {user.role === "admin" && !isStaff && conversation.status === "admin" && (
            <button className="sm-btn-ghost" onClick={() => setShowTransfer(true)}><ArrowRightLeft size={14} /> Transfer to teacher</button>
          )}
          {user.role === "admin" && isStaff && (
            <button className="sm-btn-ghost" onClick={() => setShowConnect(true)}><ArrowRightLeft size={14} /> Open parent chat</button>
          )}
          <button className="sm-btn-ghost" style={{ color: "var(--rust)", borderColor: "var(--rust)" }} onClick={onEnd}><X size={14} /> End chat</button>
        </div>
      )}

      {showConnect && (
        <ConnectParentModal
          data={data}
          teacherName={teacher?.name}
          defaultStudentId={conversation.studentId}
          onConnect={(parentId, studentId) => { onSwitchToParent(parentId, studentId); setShowConnect(false); }}
          onClose={() => setShowConnect(false)}
        />
      )}

      {showTransfer && (
        <div className="sm-modal-overlay" onClick={() => setShowTransfer(false)}>
          <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 380 }}>
            <div className="sm-modal-head">
              <h3>Transfer to a teacher</h3>
              <button className="sm-icon-btn" onClick={() => setShowTransfer(false)}><X size={16} /></button>
            </div>
            <label className="sm-field">
              <span>Teacher</span>
              <select value={teacherPick} onChange={(e) => setTeacherPick(e.target.value)}>
                <option value="">Select a teacher…</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <p className="sm-subtle" style={{ marginTop: 10 }}>
              The teacher will only see this conversation while it's open. Ending the chat removes their access to it going forward.
            </p>
            <div className="sm-modal-actions">
              <button className="sm-btn-ghost" type="button" onClick={() => setShowTransfer(false)}>Cancel</button>
              <button className="sm-btn" type="button" disabled={!teacherPick} onClick={() => { onTransfer(teacherPick); setShowTransfer(false); }}>
                <ArrowRightLeft size={15} /> Transfer
              </button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
