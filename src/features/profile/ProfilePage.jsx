import { useState } from "react";
import { AlertCircle, ArrowLeft, Check, CheckCircle2, Eye, EyeOff, Lock, LockKeyhole, Mail, Phone, ShieldCheck } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { ROLE_META } from "../../config/roles";
import { useT } from "../../i18n/LangContext";
import { LEGAL } from "../../config/legal";
import { removeAccount } from "../../domain/accounts";
import { hashPassword } from "../../lib/crypto";
import { SignaturePad } from "../signing/SignaturePad";

/* Self-service profile for every role: view/edit personal details and change
   the password. Password changes require the current password, enforce a
   minimum strength, and are applied by re-hashing — the stored value is never
   shown or compared in plain text. */
export function ProfilePage({ user, data, persist, onBack, onProfileSaved, onAccountDeleted }) {
  const { t } = useT();
  const isParent = user.role === "parent";
  const canEditContact = user.role === "teacher" || user.role === "parent" || user.role === "admin" || user.role === "manager";

  const [form, setForm] = useState({
    name: user.name || "",
    email: user.email || "",
    phone: user.phone || "",
  });
  const [detailsMsg, setDetailsMsg] = useState("");
  const [detailsErr, setDetailsErr] = useState("");
  const [savingDetails, setSavingDetails] = useState(false);

  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [showPw, setShowPw] = useState(false);
  const [pwMsg, setPwMsg] = useState("");
  const [pwErr, setPwErr] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  const [del, setDel] = useState({ open: false, password: "", err: "", busy: false });
  const deleteAccount = async () => {
    setDel((d) => ({ ...d, err: "", busy: true }));
    try {
      if ((await hashPassword(del.password)) !== user.passwordHash) { setDel((d) => ({ ...d, busy: false, err: t("profile.delete.wrong") })); return; }
      const res = removeAccount(data, user.id);
      if (res.error) { setDel((d) => ({ ...d, busy: false, err: res.error === "lastManager" ? t("profile.delete.lastManager") : t("profile.delete.failed") })); return; }
      await persist(res.data);
      onAccountDeleted && onAccountDeleted();
    } catch {
      setDel((d) => ({ ...d, busy: false, err: t("profile.delete.failed") }));
    }
  };

  const roleLabel = isParent ? t("role.parent") : (ROLE_META[user.role]?.label || user.role);

  const saveDetails = async () => {
    setDetailsErr(""); setDetailsMsg("");
    if (!form.name.trim()) { setDetailsErr(t("err.nameRequired")); return; }
    setSavingDetails(true);
    await persist({
      ...data,
      users: data.users.map((u) =>
        u.id === user.id ? { ...u, name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() } : u
      ),
    });
    setSavingDetails(false);
    setDetailsMsg(t("profile.saved"));
    setTimeout(() => setDetailsMsg(""), 2500);
    onProfileSaved && onProfileSaved();
  };

  const changePassword = async () => {
    setPwErr(""); setPwMsg("");
    // 1. Verify current password by hashing and comparing to the stored hash.
    const currentHash = await hashPassword(pw.current);
    if (currentHash !== user.passwordHash) { setPwErr(t("err.currentWrong")); return; }
    // 2. Strength checks.
    if (pw.next.length < 8) { setPwErr(t("err.passwordShort")); return; }
    if (!(/[a-zA-Z]/.test(pw.next) && /[0-9]/.test(pw.next))) { setPwErr(t("err.passwordWeak")); return; }
    if (pw.next !== pw.confirm) { setPwErr(t("err.passwordMismatch")); return; }
    if (pw.next === pw.current) { setPwErr(t("err.passwordSame")); return; }
    // 3. Re-hash and store.
    setSavingPw(true);
    const newHash = await hashPassword(pw.next);
    await persist({
      ...data,
      users: data.users.map((u) => (u.id === user.id ? { ...u, passwordHash: newHash } : u)),
    });
    setSavingPw(false);
    setPw({ current: "", next: "", confirm: "" });
    setPwMsg(t("profile.passwordChanged"));
    setTimeout(() => setPwMsg(""), 3000);
  };

  // Simple live strength meter for the new password.
  const strength = (() => {
    const p = pw.next;
    if (!p) return 0;
    let s = 0;
    if (p.length >= 8) s++;
    if (p.length >= 12) s++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
    if (/[0-9]/.test(p)) s++;
    if (/[^a-zA-Z0-9]/.test(p)) s++;
    return Math.min(s, 4);
  })();
  const strengthLabel = ["", "Weak", "Fair", "Good", "Strong"][strength];
  const strengthColor = ["var(--line)", "var(--rust)", "var(--gold)", "var(--sage)", "var(--sage)"][strength];

  return (
    <>
      <div style={{ marginBottom: 14 }}>
        <button className="sm-btn-ghost" onClick={onBack}><ArrowLeft size={15} /> {t("profile.back")}</button>
      </div>

      <Card title={t("profile.details")} eyebrow={t("profile.eyebrow")}>
        <div className="sm-profile-head">
          <div className="sm-avatar" style={{ "--chip": ROLE_META[user.role]?.color }}>
            {user.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 16 }}>{user.name}</div>
            <span className="sm-role-chip" style={{ "--chip": ROLE_META[user.role]?.color }}>{roleLabel}</span>
          </div>
        </div>

        <div className="sm-modal-grid" style={{ marginTop: 4 }}>
          <label className="sm-field">
            <span>{t("profile.name")}</span>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label className="sm-field">
            <span>{t("profile.username")}</span>
            <input value={user.username} disabled title={t("profile.usernameNote")} />
          </label>
          {canEditContact && (
            <>
              <label className="sm-field">
                <span>{t("profile.email")} <span className="sm-subtle">({t("profile.optional") || "optional"})</span></span>
                <div className="sm-input-icon"><Mail size={15} /><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              </label>
              <label className="sm-field">
                <span>{t("profile.phone")} <span className="sm-subtle">({t("profile.optional") || "optional"})</span></span>
                <div className="sm-input-icon"><Phone size={15} /><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              </label>
            </>
          )}
        </div>
        <p className="sm-subtle" style={{ fontSize: 12, marginTop: 4 }}>{t("profile.usernameNote")}</p>
        {detailsErr && <div className="sm-auth-error" style={{ marginTop: 10 }}><AlertCircle size={14} /> {detailsErr}</div>}
        <div className="sm-modal-actions">
          {detailsMsg && <span className="sm-saved-flash"><CheckCircle2 size={14} /> {detailsMsg}</span>}
          <button className="sm-btn" onClick={saveDetails} disabled={savingDetails}><Check size={15} /> {t("profile.save")}</button>
        </div>
      </Card>

      {!isParent && (
        <Card title="E-signature" eyebrow="Used to sign reports, invoices and payslips">
          {user.signature?.image && (
            <div style={{ marginBottom: 12 }}>
              <img src={user.signature.image} alt="Your saved signature" style={{ maxWidth: 260, background: "#fff", border: "1px solid var(--line)", borderRadius: 8, padding: 6 }} />
              <div className="sm-subtle" style={{ fontSize: 12 }}>Saved {new Date(user.signature.savedAt).toLocaleDateString()}. Draw a new one below to replace it.</div>
            </div>
          )}
          <p className="sm-subtle" style={{ marginTop: 0 }}>Your signature is only applied when you open a document, read it to the end and confirm with your password.</p>
          <SignaturePad onSave={(image, method) => persist({ ...data, users: data.users.map((u) => (u.id === user.id ? { ...u, signature: { image, method, savedAt: new Date().toISOString() } } : u)) })} />
        </Card>
      )}

      <Card title={t("profile.security")} eyebrow={t("profile.changePassword")}>
        <div className="sm-modal-grid" style={{ gridTemplateColumns: "1fr" }}>
          <label className="sm-field">
            <span>{t("profile.currentPassword")}</span>
            <div className="sm-input-icon">
              <Lock size={15} />
              <input type={showPw ? "text" : "password"} value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" />
              <button type="button" className="sm-pw-toggle" onClick={() => setShowPw((v) => !v)} tabIndex={-1}>
                {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </label>
          <label className="sm-field">
            <span>{t("profile.newPassword")}</span>
            <div className="sm-input-icon">
              <LockKeyhole size={15} />
              <input type={showPw ? "text" : "password"} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" />
            </div>
            {pw.next && (
              <div className="sm-pw-strength">
                <div className="sm-pw-bar">
                  {[1, 2, 3, 4].map((i) => (
                    <span key={i} style={{ background: i <= strength ? strengthColor : "var(--line)" }} />
                  ))}
                </div>
                <span style={{ color: strengthColor, fontSize: 11.5 }}>{strengthLabel}</span>
              </div>
            )}
          </label>
          <label className="sm-field">
            <span>{t("profile.confirmPassword")}</span>
            <div className="sm-input-icon">
              <LockKeyhole size={15} />
              <input type={showPw ? "text" : "password"} value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" />
            </div>
          </label>
        </div>
        {pwErr && <div className="sm-auth-error" style={{ marginTop: 10 }}><AlertCircle size={14} /> {pwErr}</div>}
        <div className="sm-modal-actions">
          {pwMsg && <span className="sm-saved-flash"><ShieldCheck size={14} /> {pwMsg}</span>}
          <button className="sm-btn" onClick={changePassword} disabled={savingPw || !pw.current || !pw.next || !pw.confirm}>
            <ShieldCheck size={15} /> {t("profile.updatePassword")}
          </button>
        </div>
      </Card>

      <Card title={t("profile.delete.title")} eyebrow={t("profile.delete.eyebrow")}>
        <p className="sm-subtle" style={{ marginTop: 0 }}>{t("profile.delete.body")}</p>
        {del.open ? (
          <>
            <label className="sm-field" style={{ maxWidth: 360 }}>
              <span>{t("profile.currentPassword")}</span>
              <div className="sm-input-icon"><Lock size={15} /><input type="password" value={del.password} onChange={(e) => setDel({ ...del, password: e.target.value })} autoComplete="current-password" /></div>
            </label>
            {del.err && <div className="sm-auth-error" style={{ marginTop: 10 }}><AlertCircle size={14} /> {del.err}</div>}
            <div className="sm-modal-actions" style={{ justifyContent: "flex-start" }}>
              <button className="sm-btn sm-btn-danger" type="button" onClick={deleteAccount} disabled={del.busy || !del.password}>{t("profile.delete.confirm")}</button>
              <button className="sm-btn-ghost" type="button" onClick={() => setDel({ open: false, password: "", err: "", busy: false })} disabled={del.busy}>{t("profile.delete.cancel")}</button>
            </div>
          </>
        ) : (
          <button className="sm-btn-ghost sm-btn-danger-ghost" type="button" onClick={() => setDel({ ...del, open: true })}>{t("profile.delete.button")}</button>
        )}
        <p className="sm-subtle" style={{ fontSize: 12, marginTop: 12 }}>
          <a href={LEGAL.privacyUrl} target="_blank" rel="noopener noreferrer">{t("profile.privacy")}</a>
        </p>
      </Card>
    </>
  );
}
