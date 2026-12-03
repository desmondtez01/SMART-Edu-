import { useState } from "react";
import { X } from "lucide-react";
import { BILLING_CYCLES, PLANS, PLAN_ORDER, STATUS_META, SUBSCRIPTION_STATUSES } from "../../tenancy/plans";

/* Super-admin editor for one school's subscription record. */
export function ManageSchoolModal({ school, onSave, onClose }) {
  const [f, setF] = useState({
    plan: school.plan, subscriptionStatus: school.subscriptionStatus, billingCycle: school.billingCycle,
    validUntil: school.validUntil || "", seatsLimit: school.seatsLimit, staffLimit: school.staffLimit,
  });
  const [error, setError] = useState("");
  const set = (p) => setF((x) => ({ ...x, ...p }));

  const changePlan = (plan) => set({ plan, seatsLimit: PLANS[plan].limits.students, staffLimit: PLANS[plan].limits.staff });

  const save = () => {
    const seats = Number(f.seatsLimit), staff = Number(f.staffLimit);
    if (!f.validUntil) return setError("Choose a valid-until date.");
    if (!Number.isInteger(seats) || seats < 1 || !Number.isInteger(staff) || staff < 1) return setError("Limits must be whole numbers of at least 1.");
    onSave({
      plan: f.plan, subscriptionStatus: f.subscriptionStatus, billingCycle: f.billingCycle,
      validUntil: f.validUntil, nextBillingDate: f.plan === "trial" ? null : f.validUntil,
      seatsLimit: seats, staffLimit: staff,
    });
  };

  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
        <div className="sm-modal-head">
          <h3>Manage {school.schoolName}</h3>
          <button className="sm-icon-btn" type="button" onClick={onClose} title="Close"><X size={16} /></button>
        </div>
        <p className="sm-subtle sm-mono" style={{ marginTop: 0 }}>{school.schoolId}</p>
        <div className="sm-modal-grid">
          <label className="sm-field"><span>Plan</span>
            <select value={f.plan} onChange={(e) => changePlan(e.target.value)}>
              {PLAN_ORDER.map((p) => <option key={p} value={p}>{PLANS[p].label}</option>)}
            </select>
          </label>
          <label className="sm-field"><span>Status</span>
            <select value={f.subscriptionStatus} onChange={(e) => set({ subscriptionStatus: e.target.value })}>
              {SUBSCRIPTION_STATUSES.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
            </select>
          </label>
          <label className="sm-field"><span>Billing cycle</span>
            <select value={f.billingCycle} onChange={(e) => set({ billingCycle: e.target.value })}>
              {BILLING_CYCLES.map((c) => <option key={c} value={c}>{c === "monthly" ? "Monthly" : "Yearly"}</option>)}
            </select>
          </label>
          <label className="sm-field"><span>Valid until</span>
            <input type="date" value={f.validUntil} onChange={(e) => set({ validUntil: e.target.value })} />
          </label>
          <label className="sm-field"><span>Student seats</span>
            <input type="number" min="1" value={f.seatsLimit} onChange={(e) => set({ seatsLimit: e.target.value })} />
          </label>
          <label className="sm-field"><span>Teacher seats</span>
            <input type="number" min="1" value={f.staffLimit} onChange={(e) => set({ staffLimit: e.target.value })} />
          </label>
        </div>
        {error && <div className="sm-auth-error" style={{ marginTop: 10 }}>{error}</div>}
        <div className="sm-modal-actions">
          <button className="sm-btn-ghost" type="button" onClick={onClose}>Cancel</button>
          <button className="sm-btn" type="button" onClick={save}>Save changes</button>
        </div>
      </div>
    </div>
  );
}
