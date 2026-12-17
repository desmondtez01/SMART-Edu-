import { withTenant } from "../tenancy/tenantData";

/* Operator data tools: export, parse, validate and PLAN an import into one school, without
   touching storage. Applying the plan (and the pre-import backup) is done by the caller through
   tenantRepository. Nothing here can write to a school other than the target the plan names.

   Backend equivalent: an operator-only service (service role, never exposed to school users)
   that stages rows into the target school_id inside a transaction. */

/** The record collections an import/export may carry. */
export const COLLECTIONS = [
  "users", "classes", "students", "attendance", "grades", "assessments", "announcements",
  "conversations", "messages", "bills", "timetable", "activities", "activityEnrollments",
  "staff", "changeRequests", "auditLog", "settings", "payrollEmployees", "payrollRuns", "signatures", "reportRemarks", "feePlans", "reportReleases",
];
const ROLES = ["manager", "admin", "teacher", "parent"];
export const EXPORT_FORMAT = "skyschool-export";

/* ------------------------------ export ------------------------------ */

const csvCell = (v) => {
  if (v === undefined || v === null) return "";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCSV(records) {
  const cols = [...new Set(records.flatMap((r) => Object.keys(r)))];
  return [cols.join(","), ...records.map((r) => cols.map((c) => csvCell(r[c])).join(","))].join("\n");
}

/** { filename, mime, text } for the whole dataset (JSON) or one collection (JSON or CSV). */
export function exportDataset(data, { schoolId, format, collection }) {
  const stamp = new Date().toISOString().slice(0, 10);
  if (format === "csv") {
    if (!COLLECTIONS.includes(collection)) throw new Error("Choose a collection for CSV export.");
    return { filename: `${schoolId}-${collection}-${stamp}.csv`, mime: "text/csv", text: toCSV(data[collection] || []) };
  }
  const names = collection && collection !== "all" ? [collection] : COLLECTIONS;
  const collections = Object.fromEntries(names.filter((n) => Array.isArray(data[n])).map((n) => [n, data[n]]));
  const envelope = { format: EXPORT_FORMAT, version: 1, schoolId, exportedAt: new Date().toISOString(), collections };
  return { filename: `${schoolId}-${collection && collection !== "all" ? collection : "all"}-${stamp}.json`, mime: "application/json", text: JSON.stringify(envelope, null, 2) };
}

/* ------------------------------ parse ------------------------------ */

export function parseCSV(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  const src = String(text).replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c !== "")) rows.push(row);
  return rows;
}

function cellValue(raw) {
  if (raw === "") return undefined;
  if (/^[[{]/.test(raw)) { try { return JSON.parse(raw); } catch { return raw; } }
  if (raw === "true") return true;
  if (raw === "false") return false;
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(raw)) return Number(raw);
  return raw;
}

/** → { ok:true, sourceSchoolId, collections } | { ok:false, error }. `collection` is required for CSV / bare arrays. */
export function parseImport(text, { format, collection }) {
  try {
    if (!String(text).trim()) return { ok: false, error: "Nothing to import — choose a file or paste data." };
    if (format === "csv") {
      if (!COLLECTIONS.includes(collection)) return { ok: false, error: "Choose which collection this CSV contains." };
      const [header, ...rows] = parseCSV(text);
      if (!header || header.length === 0) return { ok: false, error: "The CSV has no header row." };
      const records = rows.map((r) => {
        const rec = {};
        header.forEach((h, i) => { const v = cellValue(r[i] ?? ""); if (h && v !== undefined) rec[h.trim()] = v; });
        return rec;
      });
      return { ok: true, sourceSchoolId: null, collections: { [collection]: records } };
    }
    const json = JSON.parse(text);
    if (Array.isArray(json)) {
      if (!COLLECTIONS.includes(collection)) return { ok: false, error: "This JSON is a bare list — choose which collection it contains." };
      return { ok: true, sourceSchoolId: null, collections: { [collection]: json } };
    }
    if (json && json.format === EXPORT_FORMAT && json.collections) {
      return { ok: true, sourceSchoolId: json.schoolId || null, collections: json.collections };
    }
    if (json && typeof json === "object") {
      // A raw school dataset (as stored): take its record arrays.
      const collections = Object.fromEntries(Object.entries(json).filter(([, v]) => Array.isArray(v)));
      if (Object.keys(collections).length) return { ok: true, sourceSchoolId: json.schoolId || null, collections };
    }
    return { ok: false, error: "That doesn't look like a SKYschool export." };
  } catch (e) {
    return { ok: false, error: `Couldn't read the file: ${e.message}` };
  }
}

/** Renames fields before validation: mapping = { collection: { oldField: "newField" } }. */
export function applyFieldMapping(collections, mapping) {
  if (!mapping) return collections;
  const out = {};
  for (const [name, records] of Object.entries(collections)) {
    const map = mapping[name];
    out[name] = !map || !Array.isArray(records) ? records : records.map((rec) => {
      const copy = { ...rec };
      for (const [from, to] of Object.entries(map)) if (from in copy && !(to in copy)) { copy[to] = copy[from]; delete copy[from]; }
      return copy;
    });
  }
  return out;
}

/* ------------------------------ plan ------------------------------ */

/**
 * Validates an import and computes the result WITHOUT applying it.
 * opts: { mode: "merge" | "replace", onConflict: "skip" | "overwrite", remap: boolean }
 * → { errors[], warnings[], rows[{name, incoming, add, update, skip, remove}], next|null }
 */
export function planImport(current, targetSchoolId, parsed, opts) {
  const { mode = "merge", onConflict = "skip", remap = false } = opts;
  const errors = [], warnings = [], rows = [];
  const next = { ...current };

  if (parsed.sourceSchoolId && parsed.sourceSchoolId !== targetSchoolId) {
    if (remap) warnings.push(`Data comes from ${parsed.sourceSchoolId}; it will be re-assigned to ${targetSchoolId}.`);
    else errors.push(`This data belongs to ${parsed.sourceSchoolId} but the target is ${targetSchoolId}. Turn on “Re-assign to target school” to migrate it, or pick the matching school.`);
  }

  for (const [name, incoming] of Object.entries(parsed.collections)) {
    if (!COLLECTIONS.includes(name)) { errors.push(`“${name}” isn't a SKYschool collection.`); continue; }
    if (!Array.isArray(incoming)) { errors.push(`“${name}” must be a list of records.`); continue; }

    const bad = incoming.findIndex((r) => !r || typeof r !== "object" || Array.isArray(r) || typeof r.id !== "string" || !r.id);
    if (bad >= 0) { errors.push(`${name}: record ${bad + 1} has no text “id”.`); continue; }
    const seen = new Set();
    const dup = incoming.find((r) => (seen.has(r.id) ? true : (seen.add(r.id), false)));
    if (dup) { errors.push(`${name}: the id “${dup.id}” appears more than once in the import.`); continue; }

    const foreign = incoming.filter((r) => r.schoolId && r.schoolId !== targetSchoolId);
    if (foreign.length) {
      if (remap) warnings.push(`${name}: ${foreign.length} record(s) re-assigned from ${[...new Set(foreign.map((r) => r.schoolId))].join(", ")} to ${targetSchoolId}.`);
      else errors.push(`${name}: ${foreign.length} record(s) carry a different schoolId (${[...new Set(foreign.map((r) => r.schoolId))].join(", ")}).`);
    }
    const records = incoming.map((r) => ({ ...r, schoolId: targetSchoolId }));

    if (name === "users") {
      const badRole = records.find((u) => !ROLES.includes(u.role));
      if (badRole) errors.push(`users: “${badRole.id}” has an unknown role “${badRole.role}”.`);
      const noLogin = records.find((u) => !u.username || typeof u.passwordHash !== "string");
      if (noLogin) errors.push(`users: “${noLogin.id}” needs a username and a passwordHash.`);
    }

    const existing = Array.isArray(current[name]) ? current[name] : [];
    const byId = new Map(existing.map((r) => [r.id, r]));
    let add = 0, update = 0, skip = 0, remove = 0, result;
    if (mode === "replace") {
      const incomingIds = new Set(records.map((r) => r.id));
      remove = existing.filter((r) => !incomingIds.has(r.id)).length;
      records.forEach((r) => (byId.has(r.id) ? update++ : add++));
      result = records;
    } else {
      result = [...existing];
      for (const r of records) {
        if (!byId.has(r.id)) { result.push(r); add++; }
        else if (onConflict === "overwrite") { result[result.findIndex((x) => x.id === r.id)] = r; update++; }
        else skip++;
      }
    }
    next[name] = result;
    rows.push({ name, incoming: records.length, add, update, skip, remove });
  }

  // Cross-record checks on the RESULT.
  const users = next.users || [];
  const names = new Map();
  for (const u of users) {
    const k = String(u.username || "").toLowerCase();
    if (names.has(k)) { errors.push(`users: the username “${u.username}” would be used by two accounts.`); break; }
    names.set(k, true);
  }
  if (!users.some((u) => u.role === "manager")) errors.push("The school would be left without a Manager account.");
  const userIds = new Set(users.map((u) => u.id));
  const classIds = new Set((next.classes || []).map((c) => c.id));
  const studentIds = new Set((next.students || []).map((s) => s.id));
  const orphanParents = (next.students || []).filter((s) => (s.parentIds || []).some((p) => !userIds.has(p))).length;
  const orphanClasses = (next.students || []).filter((s) => (s.classIds || []).some((c) => !classIds.has(c))).length;
  const orphanGrades = (next.grades || []).filter((g) => g.studentId && !studentIds.has(g.studentId)).length;
  if (orphanParents) warnings.push(`${orphanParents} student(s) point to parents that don't exist after this import.`);
  if (orphanClasses) warnings.push(`${orphanClasses} student(s) point to classes that don't exist after this import.`);
  if (orphanGrades) warnings.push(`${orphanGrades} grade(s) point to students that don't exist after this import.`);
  if (rows.length === 0 && errors.length === 0) errors.push("There is nothing to import.");

  return { errors, warnings, rows, next: errors.length ? null : withTenant(next, targetSchoolId) };
}
