import React, { useCallback, useState } from "react";
import { AlertCircle, Eye, EyeOff, LockKeyhole, ShieldAlert, Trash2, X } from "lucide-react";
import { hashPassword } from "../lib/crypto";

/* ---------------- Delete guard (password confirmation) ----------------
   Deleting something is permanent, so every real delete button routes through
   here first: the current user has to re-enter their own password before the
   action fires. This only re-checks the already-logged-in user's password —
   it isn't a second account or an approval step, just a deliberate speed bump
   against fat-fingered clicks. */
export const DeleteGuardContext = React.createContext(null);

export function useDeleteGuard() {
  const ctx = React.useContext(DeleteGuardContext);
  // Fail closed: without the provider there is no password prompt, so a delete must not silently go through.
  if (!ctx) throw new Error("useDeleteGuard must be used inside <DeleteGuardProvider>");
  return ctx;
}

export function DeleteGuardProvider({ user, children }) {
  const [pending, setPending] = useState(null); // { label, detail, onConfirm }

  const requestDelete = useCallback((opts) => {
    setPending({ label: opts.label || "this item", detail: opts.detail || "", onConfirm: opts.onConfirm });
  }, []);

  return (
    <DeleteGuardContext.Provider value={{ requestDelete }}>
      {children}
      {pending && (
        <ConfirmDeleteModal
          user={user}
          label={pending.label}
          detail={pending.detail}
          onConfirm={() => { pending.onConfirm?.(); setPending(null); }}
          onCancel={() => setPending(null)}
        />
      )}
    </DeleteGuardContext.Provider>
  );
}

export function ConfirmDeleteModal({ user, label, detail, onConfirm, onCancel }) {
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  const submit = async () => {
    if (!password) { setError("Enter your password to confirm."); return; }
    setChecking(true);
    setError("");
    try {
      const hash = await hashPassword(password);
      if (hash !== user.passwordHash) {
        setError("That password doesn't match your account.");
        setChecking(false);
        return;
      }
      onConfirm();
    } catch (e) {
      setError("Couldn't verify your password — try again.");
      setChecking(false);
    }
  };

  const onKeyDown = (e) => { if (e.key === "Enter") submit(); };

  return (
    <div className="sm-modal-overlay sm-danger-overlay" onClick={onCancel}>
      <div className="sm-modal sm-modal-danger" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 380 }}>
        <div className="sm-modal-head">
          <h3><ShieldAlert size={17} style={{ verticalAlign: "-3px", marginRight: 6, color: "var(--rust)" }} />Confirm delete</h3>
          <button className="sm-icon-btn" onClick={onCancel}><X size={16} /></button>
        </div>
        <p className="sm-danger-notice">
          You're about to permanently delete <strong>{label}</strong>{detail ? ` — ${detail}` : ""}. This can't be undone.
        </p>
        <label className="sm-field">
          <span>Enter your password to confirm</span>
          <div className="sm-input-icon">
            <LockKeyhole size={15} />
            <input
              type={showPw ? "text" : "password"}
              value={password}
              autoFocus
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="••••••••"
              autoComplete="current-password"
            />
            <button type="button" className="sm-eye-btn" onClick={() => setShowPw((s) => !s)} tabIndex={-1}>
              {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </label>
        {error && <div className="sm-auth-error"><AlertCircle size={14} /> {error}</div>}
        <div className="sm-modal-actions">
          <button className="sm-btn-ghost" type="button" onClick={onCancel}>Cancel</button>
          <button
            className="sm-btn"
            type="button"
            style={{ background: "var(--rust)", borderColor: "var(--rust)" }}
            onClick={submit}
            disabled={checking}
          >
            <Trash2 size={15} /> {checking ? "Checking…" : "Delete permanently"}
          </button>
        </div>
      </div>
    </div>
  );
}
