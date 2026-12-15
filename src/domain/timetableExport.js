import { PERIODS } from "../config/academics";
import { roomName } from "./timetableRules";

const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

/** All lessons as CSV (one row per lesson-period) — opens in Excel/Sheets. Dataset is already school-scoped. */
export function timetableCSV(data, rules, schoolId) {
  const cls = (id) => data.classes.find((c) => c.id === id);
  const head = ["School ID", "Class", "Day", "Period", "Time", "Subject", "Teacher", "Room", "Locked"];
  const dayOrder = (d) => ["Mon", "Tue", "Wed", "Thu", "Fri"].indexOf(d);
  const rows = [...(data.timetable || [])]
    .sort((a, b) => (cls(a.classId)?.name || "").localeCompare(cls(b.classId)?.name || "") || dayOrder(a.day) - dayOrder(b.day) || a.periodId - b.periodId)
    .map((e) => {
      const p = PERIODS.find((x) => x.id === e.periodId);
      const c = cls(e.classId);
      return [schoolId || data.schoolId || "", c ? `Year ${c.year} ${c.name}` : "", e.day, p?.label || e.periodId, p?.time || "", e.subject, (data.users || []).find((u) => u.id === e.teacherId)?.name || "", roomName(rules, e.roomId), e.locked ? "yes" : ""];
    });
  return [head, ...rows].map((r) => r.map(q).join(",")).join("\r\n");
}

export function downloadText(filename, text, mime = "text/csv") {
  const url = URL.createObjectURL(new Blob(["﻿" + text], { type: `${mime};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
