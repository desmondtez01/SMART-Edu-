import { useState } from "react";
import { AlertCircle, Send, X } from "lucide-react";
import { useT } from "../../i18n/LangContext";

export function NewConversationModal({ students, onSend, onClose }) {
  const { t } = useT();
  const [studentId, setStudentId] = useState(students[0]?.id || "");
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  const submit = () => {
    if (!text.trim()) {
      setError(t("msg.writeFirst"));
      return;
    }
    onSend(studentId, subject, text);
  };

  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
        <div className="sm-modal-head">
          <h3>{t("msg.askTitle")}</h3>
          <button className="sm-icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="sm-form-col">
          {students.length > 0 && (
            <label className="sm-field">
              <span>{t("msg.regarding")}</span>
              <select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
                <option value="">{t("msg.general")}</option>
                {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          )}
          <label className="sm-field">
            <span>{t("msg.subject")}</span>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={t("msg.subjectPlaceholder")} />
          </label>
          <label className="sm-field">
            <span>{t("msg.message")}</span>
            <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("msg.messagePlaceholder")} />
          </label>
        </div>
        {error && <div className="sm-auth-error"><AlertCircle size={14} /> {error}</div>}
        <div className="sm-modal-actions">
          <button className="sm-btn-ghost" type="button" onClick={onClose}>{t("action.cancel")}</button>
          <button className="sm-btn" type="button" onClick={submit}><Send size={15} /> {t("action.send")}</button>
        </div>
      </div>
    </div>
  );
}
