import { useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Download, Eye, History, Upload } from "lucide-react";
import { Card } from "../../components/ui/Card";
import {
  COLLECTIONS, applyFieldMapping, exportDataset, parseImport, planImport,
} from "../../services/migrationService";
import { tenantRepository } from "../../services/tenantRepository";

const download = ({ filename, mime, text }) => {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const SchoolSelect = ({ registry, value, onChange, label, exclude }) => (
  <label className="sm-field"><span>{label}</span>
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Choose a school…</option>
      {registry.schools.filter((s) => s.schoolId !== exclude).map((s) => <option key={s.schoolId} value={s.schoolId}>{s.schoolId} — {s.schoolName}</option>)}
    </select>
  </label>
);

/* Operator data tools: per-school export, and a validate → preview → apply import with an
   automatic restore point. Nothing is written until "Apply". */
export function MigrationPanel({ registry, logAction }) {
  const find = (id) => registry.schools.find((s) => s.schoolId === id);

  /* ---- export ---- */
  const [exp, setExp] = useState({ schoolId: "", format: "json", collection: "all" });
  const [expMsg, setExpMsg] = useState("");
  const doExport = async () => {
    setExpMsg("");
    const school = find(exp.schoolId);
    if (!school) return setExpMsg("Choose a school to export.");
    if (exp.format === "csv" && exp.collection === "all") return setExpMsg("CSV exports one collection at a time — pick a collection.");
    try {
      const { data } = await tenantRepository.load(school);
      download(exportDataset(data, { schoolId: school.schoolId, format: exp.format, collection: exp.collection }));
      await logAction("data-export", school.schoolId, `Exported ${exp.collection} as ${exp.format.toUpperCase()}`);
      setExpMsg("Export downloaded.");
    } catch (e) {
      setExpMsg(e.message || "Export failed.");
    }
  };

  /* ---- import ---- */
  const [imp, setImp] = useState({
    targetId: "", sourceMode: "paste", sourceId: "", text: "", format: "json", collection: "students",
    mapping: "", mode: "merge", onConflict: "skip", remap: false,
  });
  const [plan, setPlan] = useState(null);
  const [msg, setMsg] = useState(null); // { kind: "ok"|"err", text }
  const [busy, setBusy] = useState(false);
  const [backup, setBackup] = useState(null);
  const setI = (patch) => { setImp((s) => ({ ...s, ...patch })); setPlan(null); setMsg(null); };

  const loadParsed = async () => {
    if (imp.sourceMode === "school") {
      const source = find(imp.sourceId);
      if (!source) return { ok: false, error: "Choose the school to copy data from." };
      const { data } = await tenantRepository.load(source);
      return { ok: true, sourceSchoolId: source.schoolId, collections: Object.fromEntries(COLLECTIONS.filter((c) => Array.isArray(data[c])).map((c) => [c, data[c]])) };
    }
    return parseImport(imp.text, { format: imp.format, collection: imp.collection });
  };

  const buildPlan = async () => {
    const target = find(imp.targetId);
    if (!target) return { error: "Choose the target school." };
    const parsed = await loadParsed();
    if (!parsed.ok) return { error: parsed.error };
    let mapping = null;
    if (imp.mapping.trim()) {
      try { mapping = JSON.parse(imp.mapping); } catch { return { error: "The field mapping isn't valid JSON." }; }
    }
    const { data } = await tenantRepository.load(target);
    return { target, plan: planImport(data, target.schoolId, { ...parsed, collections: applyFieldMapping(parsed.collections, mapping) }, imp) };
  };

  const preview = async () => {
    setBusy(true); setMsg(null);
    try {
      const res = await buildPlan();
      if (res.error) { setPlan(null); setMsg({ kind: "err", text: res.error }); } else setPlan(res.plan);
      if (res.target) setBackup(await tenantRepository.backupInfo(res.target.schoolId));
    } catch (e) {
      setMsg({ kind: "err", text: e.message || "Couldn't build the preview." });
    } finally { setBusy(false); }
  };

  const apply = async () => {
    setBusy(true); setMsg(null);
    try {
      // Re-plan against the school's CURRENT data so a change since the preview can't be overwritten blindly.
      const res = await buildPlan();
      if (res.error || res.plan.errors.length) { setPlan(res.plan || null); setMsg({ kind: "err", text: res.error || "The data changed or no longer validates — review the preview again." }); return; }
      await tenantRepository.backup(res.target.schoolId);
      await tenantRepository.save(res.target.schoolId, res.plan.next);
      const summary = res.plan.rows.map((r) => `${r.name}: +${r.add} ~${r.update} -${r.remove}`).join("; ");
      await logAction("data-import", res.target.schoolId, `${imp.mode} import${imp.sourceMode === "school" ? ` from ${imp.sourceId}` : ""} — ${summary}`);
      setPlan(null);
      setBackup(await tenantRepository.backupInfo(res.target.schoolId));
      setMsg({ kind: "ok", text: `Applied to ${res.target.schoolId}. A restore point of the previous data was saved.` });
    } catch (e) {
      setMsg({ kind: "err", text: e.message || "The import failed; nothing was changed." });
    } finally { setBusy(false); }
  };

  const restore = async () => {
    const target = find(imp.targetId);
    if (!target) return;
    setBusy(true);
    try {
      await tenantRepository.restoreBackup(target.schoolId);
      await logAction("data-restore", target.schoolId, "Restored the pre-import backup");
      setPlan(null);
      setMsg({ kind: "ok", text: `Restored ${target.schoolId} to its state before the last import.` });
    } catch (e) {
      setMsg({ kind: "err", text: e.message || "Restore failed." });
    } finally { setBusy(false); }
  };

  const readFile = async (file) => {
    if (!file) return;
    setI({ text: await file.text(), format: /\.csv$/i.test(file.name) ? "csv" : "json" });
  };

  return (
    <div className="sm-op-stack">
      <Card title="Export data" eyebrow="Operator · Data migration">
        <div className="sm-modal-grid">
          <SchoolSelect registry={registry} label="School" value={exp.schoolId} onChange={(v) => setExp({ ...exp, schoolId: v })} />
          <label className="sm-field"><span>Collection</span>
            <select value={exp.collection} onChange={(e) => setExp({ ...exp, collection: e.target.value })}>
              <option value="all">Everything</option>
              {COLLECTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="sm-field"><span>Format</span>
            <select value={exp.format} onChange={(e) => setExp({ ...exp, format: e.target.value })}>
              <option value="json">JSON</option><option value="csv">CSV (one collection)</option>
            </select>
          </label>
        </div>
        <div className="sm-form-row" style={{ marginTop: 12, marginBottom: 0 }}>
          <button className="sm-btn" type="button" onClick={doExport}><Download size={15} /> Download export</button>
          {expMsg && <span className="sm-subtle">{expMsg}</span>}
        </div>
      </Card>

      <Card title="Import / migrate data" eyebrow="Operator · Data migration">
        <div className="sm-modal-grid">
          <SchoolSelect registry={registry} label="Target school" value={imp.targetId} onChange={(v) => setI({ targetId: v })} />
          <label className="sm-field"><span>Source</span>
            <select value={imp.sourceMode} onChange={(e) => setI({ sourceMode: e.target.value, remap: e.target.value === "school" ? true : imp.remap })}>
              <option value="paste">File or pasted JSON/CSV</option><option value="school">Copy from another school</option>
            </select>
          </label>
        </div>

        {imp.sourceMode === "school" ? (
          <div style={{ marginTop: 12 }}><SchoolSelect registry={registry} label="Copy data from" value={imp.sourceId} exclude={imp.targetId} onChange={(v) => setI({ sourceId: v })} /></div>
        ) : (
          <>
            <div className="sm-modal-grid" style={{ marginTop: 12 }}>
              <label className="sm-field"><span>File</span><input type="file" accept=".json,.csv,text/csv,application/json" onChange={(e) => readFile(e.target.files?.[0])} /></label>
              <label className="sm-field"><span>Format</span>
                <select value={imp.format} onChange={(e) => setI({ format: e.target.value })}><option value="json">JSON</option><option value="csv">CSV</option></select>
              </label>
              {(imp.format === "csv" || imp.sourceMode === "paste") && (
                <label className="sm-field"><span>Collection (for CSV / bare lists)</span>
                  <select value={imp.collection} onChange={(e) => setI({ collection: e.target.value })}>{COLLECTIONS.map((c) => <option key={c}>{c}</option>)}</select>
                </label>
              )}
            </div>
            <label className="sm-field" style={{ marginTop: 12 }}><span>…or paste data</span>
              <textarea rows={5} className="sm-mono" value={imp.text} onChange={(e) => setI({ text: e.target.value })} placeholder='{"format":"skyschool-export", "collections": { … }}' />
            </label>
            <label className="sm-field" style={{ marginTop: 12 }}><span>Field mapping <span className="sm-subtle">(optional — rename fields from an older schema)</span></span>
              <input className="sm-mono" value={imp.mapping} onChange={(e) => setI({ mapping: e.target.value })} placeholder='{"students": {"fullName": "name"}}' />
            </label>
          </>
        )}

        <div className="sm-modal-grid" style={{ marginTop: 12 }}>
          <label className="sm-field"><span>Mode</span>
            <select value={imp.mode} onChange={(e) => setI({ mode: e.target.value })}>
              <option value="merge">Merge — add new records</option><option value="replace">Replace — make collections match the import</option>
            </select>
          </label>
          <label className="sm-field"><span>If a record id already exists</span>
            <select value={imp.onConflict} disabled={imp.mode === "replace"} onChange={(e) => setI({ onConflict: e.target.value })}>
              <option value="skip">Keep the existing record</option><option value="overwrite">Overwrite it</option>
            </select>
          </label>
        </div>
        <label className="sm-check" style={{ marginTop: 12, display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}>
          <input type="checkbox" checked={imp.remap} onChange={(e) => setI({ remap: e.target.checked })} />
          Re-assign records to the target school (migrate between schools)
        </label>

        <div className="sm-form-row" style={{ marginTop: 14, marginBottom: 0 }}>
          <button className="sm-btn" type="button" onClick={preview} disabled={busy}><Eye size={15} /> Validate &amp; preview</button>
          {backup && imp.targetId && <button className="sm-btn-ghost" type="button" onClick={restore} disabled={busy}><History size={14} /> Restore backup ({new Date(backup.at).toLocaleString()})</button>}
        </div>

        {msg && <div className={msg.kind === "ok" ? "sm-op-ok" : "sm-auth-error"} role="status" style={{ marginTop: 12 }}>{msg.kind === "ok" ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />} {msg.text}</div>}

        {plan && (
          <div className="sm-op-plan">
            <h4>Preview — nothing has been changed yet</h4>
            {plan.errors.map((e) => <div key={e} className="sm-auth-error"><AlertCircle size={14} /> {e}</div>)}
            {plan.warnings.map((w) => <div key={w} className="sm-op-warn"><AlertTriangle size={14} /> {w}</div>)}
            {plan.rows.length > 0 && (
              <table className="sm-table">
                <thead><tr><th>Collection</th><th>In import</th><th>Add</th><th>Update</th><th>Skip</th><th>Remove</th></tr></thead>
                <tbody>{plan.rows.map((r) => <tr key={r.name}><td>{r.name}</td><td>{r.incoming}</td><td>{r.add}</td><td>{r.update}</td><td>{r.skip}</td><td>{r.remove}</td></tr>)}</tbody>
              </table>
            )}
            <div className="sm-form-row" style={{ marginTop: 12, marginBottom: 0 }}>
              <button className="sm-btn" type="button" disabled={busy || plan.errors.length > 0} onClick={apply}><Upload size={15} /> Apply to {imp.targetId}</button>
              {plan.errors.length > 0 && <span className="sm-subtle">Fix the errors above to continue.</span>}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
