export const AUDITED_COLLECTIONS = {
  users: { label: "Account", name: (x) => x.name },
  students: { label: "Student", name: (x) => x.name },
  classes: { label: "Class", name: (x) => x.name },
  timetable: { label: "Timetable slot", name: (x) => `${x.subject || "lesson"} (${x.day} P${x.periodId})` },
  activities: { label: "Activity", name: (x) => x.title },
  activityEnrollments: { label: "Activity sign-up", name: (x) => x.status },
  bills: { label: "Bill", name: (x) => x.description },
  feePlans: { label: "Fee plan", name: (x) => x.name },
  reportReleases: { label: "Report release", name: (x) => `${x.term} · ${x.year} (${x.mode})` },
  grades: { label: "Grade", name: (x) => `score ${x.score}` },
  assessments: { label: "Assessment", name: (x) => x.title },
  announcements: { label: "Announcement", name: (x) => x.title },
  conversations: { label: "Conversation", name: (x) => x.subject },
  subjectPlan: { label: "Subject plan", name: (x) => x.name },
  changeRequests: { label: "Change request", name: (x) => `${x.type} change` },
  staff: { label: "Staff record", name: (x) => x.name },
  payrollEmployees: { label: "Payroll employee", name: (x) => x.name },
  payrollRuns: { label: "Payroll run", name: (x) => x.month },
  signatures: { label: "E-signature", name: (x) => `${x.docType} signed by ${x.signerName}` },
  reportRemarks: { label: "Report remarks", name: (x) => `${x.term} remarks` },
  settings: { label: "Setting", name: (x) => x.id },
};

// Collections deliberately NOT audited to avoid noise (chat messages, the log itself).
export const AUDIT_IGNORE = new Set(["messages", "auditLog"]);

export function shallowRecordEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/* Compares previous vs next data and returns a list of human-readable change
   descriptions for the audited collections. */
export function diffForAudit(prev, next) {
  const changes = [];
  for (const key of Object.keys(AUDITED_COLLECTIONS)) {
    if (AUDIT_IGNORE.has(key)) continue;
    const meta = AUDITED_COLLECTIONS[key];
    const before = Array.isArray(prev?.[key]) ? prev[key] : [];
    const after = Array.isArray(next?.[key]) ? next[key] : [];
    const beforeById = new Map(before.map((x) => [x.id, x]));
    const afterById = new Map(after.map((x) => [x.id, x]));

    for (const [id, item] of afterById) {
      if (!beforeById.has(id)) {
        changes.push({ action: "created", entity: meta.label, detail: safeName(meta, item) });
      } else if (!shallowRecordEqual(beforeById.get(id), item)) {
        changes.push({ action: "updated", entity: meta.label, detail: safeName(meta, item), fields: changedFields(beforeById.get(id), item) });
      }
    }
    for (const [id, item] of beforeById) {
      if (!afterById.has(id)) {
        changes.push({ action: "deleted", entity: meta.label, detail: safeName(meta, item) });
      }
    }
  }
  return changes;
}

export function safeName(meta, item) {
  try { return meta.name(item) || item.id; } catch (e) { return item.id; }
}

export function changedFields(before, after) {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const fields = [];
  for (const k of keys) {
    if (k === "passwordHash") { if (before[k] !== after[k]) fields.push("password"); continue; }
    if (JSON.stringify(before[k]) !== JSON.stringify(after[k])) fields.push(k);
  }
  return fields.slice(0, 6);
}

export const AUDIT_ACTION_META = {
  created: { label: "Created", color: "var(--sage)" },
  updated: { label: "Updated", color: "var(--gold)" },
  deleted: { label: "Deleted", color: "var(--rust)" },
};
