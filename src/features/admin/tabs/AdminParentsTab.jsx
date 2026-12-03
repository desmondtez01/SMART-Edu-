import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useDeleteGuard } from "../../../components/DeleteGuard";
import { Card } from "../../../components/ui/Card";
import { EmptyState } from "../../../components/ui/EmptyState";
import { validateTempPassword, validateUsername } from "../../../domain/accounts";
import { BLANK_PARENT_FORM } from "../../../domain/forms";
import { ParentModal } from "../ParentModal";
import { hashPassword } from "../../../lib/crypto";
import { uid } from "../../../lib/ids";

export function AdminParentsTab({ data, persist }) {
  const { requestDelete } = useDeleteGuard();

  const [newAccount, setNewAccount] = useState(BLANK_PARENT_FORM);

  const [parentSuccess, setParentSuccess] = useState(null);

  // { name, username, tempPassword }
  const [savingParent, setSavingParent] = useState(false);

  const [accountMsg, setAccountMsg] = useState("");

  const [showAccountModal, setShowAccountModal] = useState(false);

  const openCreateAccount = () => {
    setNewAccount(BLANK_PARENT_FORM);
    setAccountMsg("");
    setParentSuccess(null);
    setShowAccountModal(true);
  };

  /* Parents are the only accounts created here — teacher logins are made on
     the Teachers tab, and the login itself is generated rather than invented
     by the admin, matching how teachers are onboarded. */
  const addAccount = async () => {
    setAccountMsg("");
    const f = newAccount;
    if (!f.firstName.trim() || !f.lastName.trim()) {
      setAccountMsg("First and last name are required.");
      return;
    }
    if (!f.email.trim()) {
      setAccountMsg("An email is required so the school can contact them.");
      return;
    }
    const email = f.email.trim().toLowerCase();
    const username = f.username.trim().toLowerCase();
    const userErr = validateUsername(f.username, data.users);
    if (userErr) { setAccountMsg(userErr); return; }
    const pwErr = validateTempPassword(f.tempPassword);
    if (pwErr) { setAccountMsg(pwErr); return; }
    const name = `${f.firstName.trim()} ${f.lastName.trim()}`;
    const tempPassword = f.tempPassword;
    const passwordHash = await hashPassword(tempPassword);
    const parent = {
      id: uid("u"),
      name,
      firstName: f.firstName.trim(),
      lastName: f.lastName.trim(),
      role: "parent",
      title: f.relationship || "Parent",
      relationship: f.relationship,
      nationality: f.nationality,
      email,
      phone: f.phone.trim(),
      username,
      passwordHash,
      // Forces the password change screen on their very first sign-in.
      mustChangePassword: true,
    };
    setSavingParent(true);
    await persist({ ...data, users: [...data.users, parent] });
    setSavingParent(false);
    setParentSuccess({ name, username, tempPassword });
  };

  const removeAccount = (id) => {
    persist({
      ...data,
      users: data.users.filter((u) => u.id !== id),
      classes: data.classes.map((c) => (c.homeroomTeacherId === id ? { ...c, homeroomTeacherId: "" } : c)),
      students: data.students.map((s) => ({ ...s, parentIds: s.parentIds.filter((pid) => pid !== id) })),
    });
  };

  const parentAccounts = data.users.filter((u) => u.role === "parent");
  return (
    <Card
      title="Parents & guardians"
      eyebrow="Admin · Families"
      right={<button className="sm-btn" onClick={openCreateAccount}><Plus size={15} /> Add parent</button>}
    >
      <p className="sm-subtle" style={{ marginTop: -6, marginBottom: 12 }}>
        Register a guardian here with their contact details, then link them to a student from “Add student”.
        Teacher logins are created on the Teachers tab when you add a teacher.
      </p>
      <table className="sm-table">
        <thead><tr><th>Name</th><th>Relationship</th><th>Contact</th><th>Children</th><th>Username</th><th></th></tr></thead>
        <tbody>
          {parentAccounts.map((u) => {
            const kids = data.students.filter((s) => s.parentIds.includes(u.id));
            return (
              <tr key={u.id}>
                <td>
                  {u.name}
                  {u.nationality && <div className="sm-subtle" style={{ fontSize: 11.5 }}>{u.nationality}</div>}
                </td>
                <td>{u.relationship || <span className="sm-subtle">—</span>}</td>
                <td className="sm-subtle" style={{ fontSize: 12 }}>
                  {u.email || u.phone
                    ? <>{u.email}{u.email && u.phone ? <br /> : null}{u.phone}</>
                    : "—"}
                </td>
                <td>{kids.length ? kids.map((k) => k.name).join(", ") : <span className="sm-subtle">None linked</span>}</td>
                <td className="sm-mono">{u.username}</td>
                <td><button className="sm-icon-btn" onClick={() => requestDelete({ label: `parent account "${u.name}"`, detail: kids.length ? `linked to ${kids.map((k) => k.name).join(", ")}` : "", onConfirm: () => removeAccount(u.id) })} title="Remove"><Trash2 size={15} /></button></td>
              </tr>
            );
          })}
          {parentAccounts.length === 0 && <tr><td colSpan={6}><EmptyState text="No parent accounts yet. Click “Add parent” above." /></td></tr>}
        </tbody>
      </table>

      {showAccountModal && (
        <ParentModal
          form={newAccount}
          setForm={setNewAccount}
          users={data.users}
          error={accountMsg}
          success={parentSuccess}
          saving={savingParent}
          onSave={addAccount}
          onClose={() => setShowAccountModal(false)}
        />
      )}
    </Card>
  );
}
