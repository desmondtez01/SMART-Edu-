import { useState } from "react";
import { AlertCircle, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { useDeleteGuard } from "../../components/DeleteGuard";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { CredentialsPanel } from "../admin/CredentialsPanel";
import { suggestUsername, validateTempPassword, validateUsername } from "../../domain/accounts";
import { hashPassword } from "../../lib/crypto";
import { uid } from "../../lib/ids";
import { generateTempPassword } from "../../lib/passwords";
import { DEPARTMENTS } from "../../domain/access";
import { AccessModal } from "./AccessModal";

const BLANK = { firstName: "", lastName: "", email: "", username: "", tempPassword: "" };

/* The Manager creates (and removes) Administrator accounts for their own school. Admins can then
   create teachers, parents and students. The new user is written into this school's dataset only. */
export function ManagerAdminsView({ data, persist }) {
  const { requestDelete } = useDeleteGuard();
  const [form, setForm] = useState(null); // null = closed
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(null);
  const [accessFor, setAccessFor] = useState(null);

  const admins = data.users.filter((u) => u.role === "admin");
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const open = () => { setForm({ ...BLANK, tempPassword: generateTempPassword() }); setError(""); setCreated(null); };
  const close = () => { setForm(null); setCreated(null); };
  const suggestion = form ? suggestUsername(form.firstName, form.lastName, data.users) : "";

  const save = async () => {
    setError("");
    if (!form.firstName.trim() || !form.lastName.trim()) return setError("First and last name are required.");
    if (!form.email.trim()) return setError("An email is required so they can be contacted.");
    const userErr = validateUsername(form.username, data.users);
    if (userErr) return setError(userErr);
    const pwErr = validateTempPassword(form.tempPassword);
    if (pwErr) return setError(pwErr);
    const name = `${form.firstName.trim()} ${form.lastName.trim()}`;
    const username = form.username.trim().toLowerCase();
    setSaving(true);
    try {
      const admin = {
        id: uid("u"), name, role: "admin", title: "Administrator",
        email: form.email.trim().toLowerCase(), username,
        passwordHash: await hashPassword(form.tempPassword),
        mustChangePassword: true,
      };
      await persist({ ...data, users: [...data.users, admin] });
      setCreated({ name, username, tempPassword: form.tempPassword });
    } catch {
      setError("Couldn't create the account — please try again.");
    } finally {
      setSaving(false);
    }
  };

  const remove = (a) => requestDelete({
    label: `administrator "${a.name}"`,
    detail: a.username,
    onConfirm: () => persist({ ...data, users: data.users.filter((u) => u.id !== a.id) }),
  });

  const teachers = data.users.filter((u) => u.role === "teacher");
  const toggleSub = (t) => persist({ ...data, users: data.users.map((u) => (u.id === t.id ? { ...u, access: { ...(u.access || {}), grants: u.access?.grants?.includes("subscription") ? [] : ["subscription"] } } : u)) });

  return (
    <>
    <Card title="Administrators" eyebrow="Manager · Accounts" right={<button className="sm-btn" type="button" onClick={open}><Plus size={15} /> Add administrator</button>}>
      <p className="sm-subtle" style={{ marginTop: -4, marginBottom: 12 }}>
        Administrators run day-to-day operations: they add teachers, parents and students and manage classes. They can only
        ever see this school's data. Each new account must choose its own password at first sign-in.
      </p>
      {admins.length === 0 ? (
        <EmptyState text="No administrators yet — you can add one, or manage everything yourself from the Manager tabs." />
      ) : (
        <table className="sm-table">
          <thead><tr><th>Name</th><th>Department</th><th>Username</th><th>Email</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {admins.map((a) => (
              <tr key={a.id}>
                <td>{a.name}</td>
                <td>{DEPARTMENTS[a.access?.department]?.label || "Full administrator"}</td>
                <td className="sm-mono">{a.username}</td>
                <td>{a.email || <span className="sm-subtle">—</span>}</td>
                <td>{a.mustChangePassword ? <span className="sm-tag">Invite pending</span> : <span className="sm-tag sm-tag-exam">Active</span>}</td>
                <td className="sm-row-actions"><button className="sm-btn-ghost" type="button" onClick={() => setAccessFor(a)}>Page access</button> <button className="sm-icon-btn" type="button" onClick={() => remove(a)} title="Remove"><Trash2 size={15} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {form && (
        <div className="sm-modal-overlay" onClick={close}>
          <div className="sm-modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            {created ? (
              <div className="sm-modal-success">
                <h3>{created.name} was added</h3>
                <p>Share these sign-in details with them (plus your School ID):</p>
                <CredentialsPanel portal="Administrator" username={created.username} tempPassword={created.tempPassword} />
                <button className="sm-btn sm-btn-block" type="button" onClick={close}>Done</button>
              </div>
            ) : (
              <>
                <div className="sm-modal-head"><h3>Add an administrator</h3><button className="sm-icon-btn" type="button" onClick={close}><X size={16} /></button></div>
                <div className="sm-modal-grid">
                  <label className="sm-field"><span>First name</span><input value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} /></label>
                  <label className="sm-field"><span>Last name</span><input value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} /></label>
                  <label className="sm-field"><span>Email</span><input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} /></label>
                  <label className="sm-field"><span>Username</span>
                    <input value={form.username} onChange={(e) => set({ username: e.target.value })} autoCapitalize="none" />
                    {suggestion && suggestion !== form.username && <button type="button" className="sm-link-btn" onClick={() => set({ username: suggestion })}>Use “{suggestion}”</button>}
                  </label>
                  <label className="sm-field" style={{ gridColumn: "1 / -1" }}><span>Temporary password</span>
                    <div className="sm-input-icon">
                      <input className="sm-mono" value={form.tempPassword} onChange={(e) => set({ tempPassword: e.target.value })} />
                      <button type="button" className="sm-eye-btn" title="Generate" onClick={() => set({ tempPassword: generateTempPassword() })}><RefreshCw size={15} /></button>
                    </div>
                  </label>
                </div>
                {error && <div className="sm-auth-error" style={{ marginTop: 10 }}><AlertCircle size={14} /> {error}</div>}
                <div className="sm-modal-actions">
                  <button className="sm-btn-ghost" type="button" onClick={close}>Cancel</button>
                  <button className="sm-btn" type="button" onClick={save} disabled={saving}><Plus size={15} /> {saving ? "Adding…" : "Add administrator"}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {accessFor && (
        <AccessModal
          admin={accessFor}
          onClose={() => setAccessFor(null)}
          onSave={(access) => { persist({ ...data, users: data.users.map((u) => (u.id === accessFor.id ? { ...u, access } : u)) }); setAccessFor(null); }}
        />
      )}
    </Card>
    {teachers.length > 0 && (
      <Card title="Teacher access" eyebrow="Manager · Subscription page">
        <p className="sm-subtle" style={{ marginTop: -4 }}>Only you see the Subscription page by default. Tick a teacher to let them view it (they can't change the plan).</p>
        <div className="sm-access-list">
          {teachers.map((t) => (
            <label key={t.id} className="sm-check">
              <input type="checkbox" checked={!!t.access?.grants?.includes("subscription")} onChange={() => toggleSub(t)} /> {t.name}
            </label>
          ))}
        </div>
      </Card>
    )}
    </>
  );
}
