import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { SAMPLE_LOGINS, canLoadSample, mergeSampleData, sampleConflicts } from "../../data/tenantSeed";
import { useTenant } from "../../tenancy/TenantContext";

/* Opt-in demo content. New schools start empty; this adds sample classes, students, teachers,
   parents, grades and bills (with demo logins) — only while the school has no records of its own. */
export function LoadSampleCard({ data, persist }) {
  const { school } = useTenant();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!canLoadSample(data)) return null;

  const load = async () => {
    setError("");
    const conflicts = sampleConflicts(data, school);
    if (conflicts.length) {
      setError(`Can't load the demo: your account's username clashes with a demo login (${conflicts.join(", ")}).`);
      return;
    }
    setBusy(true);
    try {
      await persist(mergeSampleData(data, school));
      setConfirming(false);
    } catch {
      setError("Couldn't load the demo data — please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Start from demo data?" eyebrow="Manager · Optional" right={<FlaskConical size={16} />}>
      <p className="sm-subtle" style={{ marginTop: 0 }}>
        Your school is empty. To explore SKYschool with realistic content, load demo sample data: classes, students, a
        timetable, grades, bills, and demo administrator, teacher and parent logins. Do this on a trial or practice
        school — the demo logins use well-known passwords.
      </p>
      {confirming ? (
        <>
          <ul className="sm-plan-list" style={{ marginBottom: 12 }}>
            {SAMPLE_LOGINS.map(([role, user, pass]) => (
              <li key={role}>{role}: <span className="sm-mono">{user}</span> / <span className="sm-mono">{pass}</span></li>
            ))}
          </ul>
          {error && <div className="sm-auth-error" style={{ marginBottom: 10 }}>{error}</div>}
          <div className="sm-form-row" style={{ marginBottom: 0 }}>
            <button className="sm-btn" type="button" onClick={load} disabled={busy}>{busy ? "Loading…" : "Yes, load demo data"}</button>
            <button className="sm-btn-ghost" type="button" onClick={() => setConfirming(false)} disabled={busy}>Cancel</button>
          </div>
        </>
      ) : (
        <button className="sm-btn-ghost" type="button" onClick={() => setConfirming(true)}>Load Demo Sample Data</button>
      )}
    </Card>
  );
}
