import { useEffect, useState } from "react";
import { Check, CircleDot, Plus } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { botRespond } from "../../domain/assistantBot";
import { BOT_SENDER_ID, CONVO_STATUS_META, isUnread, lastMessageOf, readKey } from "../../domain/messaging";
import { AdminNewChatModal } from "./AdminNewChatModal";
import { ConversationThread } from "./ConversationThread";
import { NewConversationModal } from "./NewConversationModal";
import { TeacherNewChatModal } from "./TeacherNewChatModal";
import { useT } from "../../i18n/LangContext";
import { timeAgo } from "../../lib/dates";
import { uid } from "../../lib/ids";

export function MessagesTab({ data, persist, user }) {
  const { t } = useT();
  const [activeId, setActiveId] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [adminFilter, setAdminFilter] = useState("attention");

  const conversations = data.conversations || [];
  const messages = data.messages || [];

  /* Records that this user has now seen the conversation. Kept out of the
     audited collections so it never appears in the manager's change log. */
  const markRead = (convoId) => {
    const last = lastMessageOf(data, convoId);
    if (!last) return;
    const key = readKey(convoId, user.id);
    const reads = data.reads || {};
    if (reads[key] && reads[key] >= last.createdAt) return; // already current
    persist({ ...data, reads: { ...reads, [key]: new Date().toISOString() } });
  };

  const openConversation = (id) => {
    setActiveId(id);
    markRead(id);
  };

  /* If a reply lands while the thread is already open, clear the alert rather
     than leaving a stale unread marker behind. */
  useEffect(() => {
    if (!activeId) return;
    const convo = (data.conversations || []).find((c) => c.id === activeId);
    if (convo && isUnread(data, convo, user)) markRead(activeId);
    // Deliberately keyed on the data that can change while a thread is open; markRead/data/user
    // are re-created every render and would re-fire this on each keystroke elsewhere.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, data.messages, data.reads]);

  /* Conversations come in two kinds:
     - "parent": the parent-facing flow (bot → admin → teacher).
     - "staff":  a direct teacher ↔ admin chat, where both sides can always
                 reply. Admin can later switch a staff chat over to the parent
                 when the teacher needs to speak to them directly. */
  /* Visibility — the privacy boundary of the whole messaging system:
     - PARENT:  only their own parent conversations. Staff chats (teacher ↔
                admin) are never visible to them, nor is any other family's.
     - TEACHER: only conversations they are attached to.
     - ADMIN:   everything, including chats the School Assistant is still
                handling. The filter below defaults to hiding bot chats so the
                assistant still saves them work, but nothing is hidden by force. */
  const allForUser = conversations.filter((c) => {
    if (user.role === "admin") return true;
    if (user.role === "parent") return (c.kind || "parent") === "parent" && c.parentId === user.id;
    if (user.role === "teacher") return c.teacherId === user.id;
    return false;
  });

  const matchesFilter = (c) => {
    if (user.role !== "admin") return true;
    if (adminFilter === "all") return true;
    if (adminFilter === "attention") return c.status === "admin";
    if (adminFilter === "bot") return c.status === "bot";
    if (adminFilter === "staff") return (c.kind || "parent") === "staff";
    if (adminFilter === "teacher") return c.status === "teacher";
    if (adminFilter === "closed") return c.status === "closed";
    return true;
  };

  const visible = allForUser
    .filter(matchesFilter)
    .sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));

  const active = conversations.find((c) => c.id === activeId) || null;

  /* Runs the assistant against a freshly-sent parent message and returns the
     extra messages + any status change to fold into the same persist call, so
     the bot's reply appears instantly in one atomic update. */
  const buildBotTurn = (convo, parentText, baseTime) => {
    const { reply, action } = botRespond(data, convo, parentText);
    const extraMsgs = [];
    const t1 = new Date(new Date(baseTime).getTime() + 1000).toISOString();
    extraMsgs.push({ id: uid("m"), conversationId: convo.id, senderId: BOT_SENDER_ID, senderRole: "bot", text: reply, createdAt: t1 });
    let statusPatch = {};
    if (action.type === "transfer") {
      const t2 = new Date(new Date(baseTime).getTime() + 1500).toISOString();
      extraMsgs.push({ id: uid("m"), conversationId: convo.id, senderId: BOT_SENDER_ID, senderRole: "system", text: `Connected to ${action.teacherName}.`, createdAt: t2 });
      statusPatch = { status: "teacher", teacherId: action.teacherId };
    } else if (action.type === "escalate") {
      const t2 = new Date(new Date(baseTime).getTime() + 1500).toISOString();
      extraMsgs.push({ id: uid("m"), conversationId: convo.id, senderId: BOT_SENDER_ID, senderRole: "system", text: "Handed to the school office.", createdAt: t2 });
      statusPatch = { status: "admin" };
    }
    return { extraMsgs, statusPatch, lastTime: extraMsgs[extraMsgs.length - 1].createdAt };
  };

  const addMessage = (conversationId, senderId, senderRole, text) => {
    const now = new Date().toISOString();
    const msg = { id: uid("m"), conversationId, senderId, senderRole, text, createdAt: now };
    const convo = conversations.find((c) => c.id === conversationId);

    // If a parent replies while the bot is still handling the chat, let the bot answer.
    if (convo && convo.status === "bot" && senderRole === "parent") {
      const { extraMsgs, statusPatch, lastTime } = buildBotTurn(convo, text, now);
      const nextConvos = conversations.map((c) => (c.id === conversationId ? { ...c, ...statusPatch, updatedAt: lastTime } : c));
      persist({ ...data, messages: [...messages, msg, ...extraMsgs], conversations: nextConvos });
      return;
    }

    const nextConvos = conversations.map((c) => (c.id === conversationId ? { ...c, updatedAt: now } : c));
    persist({ ...data, messages: [...messages, msg], conversations: nextConvos });
  };

  const startConversation = (studentId, subject, firstText) => {
    const now = new Date().toISOString();
    const convo = {
      id: uid("conv"),
      kind: "parent",
      parentId: user.id,
      studentId: studentId || "",
      subject: subject.trim() || "General enquiry",
      status: "bot",
      teacherId: "",
      createdAt: now,
      updatedAt: now,
    };
    const msg = { id: uid("m"), conversationId: convo.id, senderId: user.id, senderRole: "parent", text: firstText.trim(), createdAt: now };
    const { extraMsgs, statusPatch, lastTime } = buildBotTurn(convo, firstText.trim(), now);
    const finalConvo = { ...convo, ...statusPatch, updatedAt: lastTime };
    persist({ ...data, conversations: [...conversations, finalConvo], messages: [...messages, msg, ...extraMsgs] });
    setActiveId(convo.id);
    setShowNew(false);
  };

  /* Admin starts a chat with any parent or teacher. Parent chats skip the bot
     (a human already initiated them); teacher chats open as staff chats. */
  const startAsAdmin = ({ targetId, targetRole, studentId, subject, firstText }) => {
    const now = new Date().toISOString();
    const isTeacher = targetRole === "teacher";
    const convo = {
      id: uid("conv"),
      kind: isTeacher ? "staff" : "parent",
      parentId: isTeacher ? "" : targetId,
      teacherId: isTeacher ? targetId : "",
      studentId: studentId || "",
      subject: subject.trim() || (isTeacher ? "Staff message" : "Message from the school office"),
      status: isTeacher ? "staff" : "admin",
      createdAt: now,
      updatedAt: now,
    };
    const msg = { id: uid("m"), conversationId: convo.id, senderId: user.id, senderRole: "admin", text: firstText.trim(), createdAt: now };
    persist({ ...data, conversations: [...conversations, convo], messages: [...messages, msg] });
    setActiveId(convo.id);
    setShowNew(false);
  };

  /* Teacher opens a direct line to the office. */
  const startAsTeacher = ({ studentId, subject, firstText }) => {
    const now = new Date().toISOString();
    const convo = {
      id: uid("conv"),
      kind: "staff",
      parentId: "",
      teacherId: user.id,
      studentId: studentId || "",
      subject: subject.trim() || "Message to the office",
      status: "staff",
      createdAt: now,
      updatedAt: now,
    };
    const msg = { id: uid("m"), conversationId: convo.id, senderId: user.id, senderRole: "teacher", text: firstText.trim(), createdAt: now };
    persist({ ...data, conversations: [...conversations, convo], messages: [...messages, msg] });
    setActiveId(convo.id);
    setShowNew(false);
  };

  /* Admin converts a staff chat into a parent conversation, handing the
     teacher a direct line to that parent. The whole history carries over so
     the parent has context and nothing is lost. */
  /* Admin connects a parent so the teacher can speak to them directly.

     The staff chat is NOT converted — it stays a private teacher ↔ admin
     thread. Instead a brand-new parent conversation is opened, starting empty.
     Doing it structurally (rather than hiding old messages behind a filter)
     means the parent physically cannot see what was said to the office
     beforehand, even if a future view forgot to filter. */
  const switchToParent = (conversationId, parentId, studentId, openingText) => {
    const source = conversations.find((c) => c.id === conversationId);
    if (!source) return;
    const parent = data.users.find((u) => u.id === parentId);
    const teacher = data.users.find((u) => u.id === source.teacherId);
    const now = new Date().toISOString();
    const later = new Date(Date.now() + 500).toISOString();

    const fresh = {
      id: uid("conv"),
      kind: "parent",
      parentId,
      teacherId: source.teacherId,
      studentId: studentId || source.studentId || "",
      subject: source.subject || "Message from the school",
      status: "teacher",
      openedFrom: conversationId, // for admin reference only
      createdAt: now,
      updatedAt: now,
    };

    const newMsgs = [{
      id: uid("m"), conversationId: fresh.id, senderId: user.id, senderRole: "system",
      text: `${user.name} connected you with ${teacher?.name || "a teacher"}.`,
      createdAt: now,
    }];
    if (openingText && openingText.trim()) {
      newMsgs.push({
        id: uid("m"), conversationId: fresh.id, senderId: source.teacherId,
        senderRole: "teacher", text: openingText.trim(), createdAt: later,
      });
      fresh.updatedAt = later;
    }
    // Note it in the staff chat so the teacher knows the parent line is open.
    newMsgs.push({
      id: uid("m"), conversationId, senderId: user.id, senderRole: "system",
      text: `${user.name} opened a separate chat between ${teacher?.name || "the teacher"} and ${parent?.name || "the parent"}. This staff conversation stays private.`,
      createdAt: now,
    });

    persist({
      ...data,
      conversations: [...conversations.map((c) => (c.id === conversationId ? { ...c, updatedAt: now } : c)), fresh],
      messages: [...messages, ...newMsgs],
    });
    setActiveId(fresh.id);
  };

  const transferToTeacher = (conversationId, teacherId) => {
    const teacher = data.users.find((u) => u.id === teacherId);
    const now = new Date().toISOString();
    const sysMsg = { id: uid("m"), conversationId, senderId: user.id, senderRole: "system", text: `Transferred to ${teacher?.name || "a teacher"} by ${user.name}.`, createdAt: now };
    const nextConvos = conversations.map((c) => (c.id === conversationId ? { ...c, status: "teacher", teacherId, updatedAt: now } : c));
    persist({ ...data, conversations: nextConvos, messages: [...messages, sysMsg] });
  };

  const endChat = (conversationId) => {
    const now = new Date().toISOString();
    const sysMsg = { id: uid("m"), conversationId, senderId: user.id, senderRole: "system", text: `Conversation ended by ${user.name}.`, createdAt: now };
    const nextConvos = conversations.map((c) => (c.id === conversationId ? { ...c, status: "closed", updatedAt: now, closedAt: now } : c));
    persist({ ...data, conversations: nextConvos, messages: [...messages, sysMsg] });
  };

  const escalateToOffice = (conversationId) => {
    const now = new Date().toISOString();
    const sysMsg = { id: uid("m"), conversationId, senderId: BOT_SENDER_ID, senderRole: "system", text: "Handed to the school office at the parent's request.", createdAt: now };
    const nextConvos = conversations.map((c) => (c.id === conversationId ? { ...c, status: "admin", updatedAt: now } : c));
    persist({ ...data, conversations: nextConvos, messages: [...messages, sysMsg] });
  };

  if (active) {
    return (
      <ConversationThread
        conversation={active}
        messages={messages.filter((m) => m.conversationId === active.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt))}
        data={data}
        user={user}
        onBack={() => setActiveId(null)}
        onSend={(text) => addMessage(active.id, user.id, user.role, text)}
        onTransfer={(teacherId) => transferToTeacher(active.id, teacherId)}
        onEnd={() => endChat(active.id)}
        onEscalate={() => escalateToOffice(active.id)}
        onSwitchToParent={(parentId, studentId, openingText) => switchToParent(active.id, parentId, studentId, openingText)}
      />
    );
  }

  return (
    <Card
      title={t("msg.title")}
      eyebrow={user.role === "admin" ? "Admin · Live chat" : user.role === "teacher" ? "Teacher · Live chat" : t("msg.eyebrow")}
      right={
        user.role === "parent" ? <button className="sm-btn" onClick={() => setShowNew(true)}><Plus size={15} /> {t("msg.new")}</button>
        : user.role === "admin" ? <button className="sm-btn" onClick={() => setShowNew(true)}><Plus size={15} /> New chat</button>
        : user.role === "teacher" ? <button className="sm-btn" onClick={() => setShowNew(true)}><Plus size={15} /> Message the office</button>
        : null
      }
    >
      {user.role === "parent" && (
        <p className="sm-subtle" style={{ marginTop: -6, marginBottom: 14 }}>
          {t("msg.assistantIntro")}
        </p>
      )}
      {user.role === "admin" && (
        <p className="sm-subtle" style={{ marginTop: -6, marginBottom: 14 }}>
          Start a chat with any parent or teacher, or pick up conversations the School Assistant has escalated. In a staff chat you can connect a parent in when the teacher needs to speak with them directly.
        </p>
      )}
      {user.role === "teacher" && (
        <p className="sm-subtle" style={{ marginTop: -6, marginBottom: 14 }}>
          You can message the office any time. Parent conversations appear here once the office (or the School Assistant) connects you — ending one closes it for good.
        </p>
      )}
      {user.role === "admin" && (
        <div className="sm-chips" style={{ marginBottom: 12 }}>
          {[
            { id: "attention", label: "Needs you" },
            { id: "teacher", label: "With teachers" },
            { id: "staff", label: "Staff chats" },
            { id: "bot", label: "Assistant" },
            { id: "closed", label: "Closed" },
            { id: "all", label: "All" },
          ].map((f) => {
            const n = allForUser.filter((c) => {
              if (f.id === "all") return true;
              if (f.id === "attention") return c.status === "admin";
              if (f.id === "bot") return c.status === "bot";
              if (f.id === "staff") return (c.kind || "parent") === "staff";
              if (f.id === "teacher") return c.status === "teacher";
              if (f.id === "closed") return c.status === "closed";
              return true;
            }).length;
            return (
              <button
                key={f.id}
                type="button"
                className={`sm-chip-toggle${adminFilter === f.id ? " is-on" : ""}`}
                onClick={() => setAdminFilter(f.id)}
              >
                {adminFilter === f.id && <Check size={13} />} {f.label} <span className="sm-chip-count">{n}</span>
              </button>
            );
          })}
        </div>
      )}
      <ul className="sm-convo-list">
        {visible.map((c) => {
          const meta = CONVO_STATUS_META[c.status] || CONVO_STATUS_META.admin;
          const isStaff = (c.kind || "parent") === "staff";
          const unread = isUnread(data, c, user);
          const parent = data.users.find((u) => u.id === c.parentId);
          const teacher = data.users.find((u) => u.id === c.teacherId);
          const student = data.students.find((s) => s.id === c.studentId);
          const last = messages.filter((m) => m.conversationId === c.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
          // Who the current user is talking to, in a line.
          let counterpart = "";
          if (user.role === "admin") counterpart = isStaff ? (teacher?.name || "Teacher") : (parent?.name || "Parent");
          else if (user.role === "teacher") counterpart = isStaff ? "School office" : (parent?.name || "Parent");
          return (
            <li key={c.id} className={`sm-convo-row${unread ? " is-unread" : ""}`} onClick={() => openConversation(c.id)}>
              {unread && <span className="sm-unread-dot" title={t("msg.newMessage")} />}
              <div className="sm-convo-main">
                <div className="sm-convo-top">
                  <strong>{c.subject}</strong>
                  <span className="sm-status-dot" style={{ "--chip": meta.color }}><CircleDot size={10} /> {meta.label}</span>
                </div>
                <div className="sm-subtle">
                  {counterpart ? `${counterpart} · ` : ""}
                  {student ? student.name : "No student specified"}
                </div>
                {last && <p className="sm-convo-preview">{last.senderRole === "system" ? last.text : `${last.senderId === user.id ? "You" : (data.users.find(u=>u.id===last.senderId)?.name || "").split(" ")[0]}: ${last.text}`}</p>}
              </div>
              <div className="sm-convo-time sm-subtle">{timeAgo(c.updatedAt || c.createdAt)}</div>
            </li>
          );
        })}
        {visible.length === 0 && (
          <EmptyState text={user.role === "parent" ? t("msg.none") : "No conversations here."} />
        )}
      </ul>

      {showNew && user.role === "parent" && (
        <NewConversationModal
          students={data.students.filter((s) => s.parentIds.includes(user.id))}
          onSend={startConversation}
          onClose={() => setShowNew(false)}
        />
      )}
      {showNew && user.role === "admin" && (
        <AdminNewChatModal data={data} onSend={startAsAdmin} onClose={() => setShowNew(false)} />
      )}
      {showNew && user.role === "teacher" && (
        <TeacherNewChatModal data={data} user={user} onSend={startAsTeacher} onClose={() => setShowNew(false)} />
      )}
    </Card>
  );
}
