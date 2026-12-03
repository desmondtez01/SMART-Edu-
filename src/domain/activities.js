import { fmtDate, todayISO } from "../lib/dates";
import { money } from "../lib/format";
import { uid } from "../lib/ids";

export const ACTIVITY_CATEGORIES = {
  eca: { label: "Compulsory Club (ECA)", short: "ECA", defaultCapacity: 30 },
  asa: { label: "After-School Activity (ASA)", short: "ASA", defaultCapacity: 30 },
  trip: { label: "School Trip", short: "Trip", defaultCapacity: null },
};

export const ALL_ACTIVITY_YEARS = [7, 8, 9, 10, 11];

export const ALL_ACTIVITY_TERMS = ["Term 1", "Term 2", "Term 3"];

/* Total fee for one student = the per-term rate × however many terms the
   activity runs across (an activity with no terms set behaves as 1 term). */
export function activityTermCount(activity) {
  return Array.isArray(activity.terms) && activity.terms.length > 0 ? activity.terms.length : 1;
}

export function activityTotalFee(activity) {
  return (activity.fee || 0) * activityTermCount(activity);
}

export function feeLabel(activity) {
  if (!activity.fee) return "Free";
  return money(activity.fee);
}

export function yearsLabel(activity) {
  if (!activity.years || activity.years.length === 0 || activity.years.length === ALL_ACTIVITY_YEARS.length) return "All years";
  return activity.years.map((y) => `Year ${y}`).join(", ");
}

export function termsLabel(activity) {
  return activity.terms && activity.terms.length > 0 ? activity.terms[0] : "Term 1";
}

export function activityDates(activity) {
  if (activity.dates && activity.dates.length) return activity.dates;
  return activity.date ? [activity.date] : [];
}

export function datesLabel(activity) {
  const dates = activityDates(activity);
  if (dates.length === 0) return "No date set";
  return [...dates].sort().map((d) => fmtDate(d)).join(", ");
}

export function earliestDate(activity) {
  const dates = activityDates(activity);
  return dates.length ? [...dates].sort()[0] : todayISO();
}

export function activityMatchesStudent(activity, yearNum) {
  if (!activity.years || activity.years.length === 0) return true;
  if (yearNum == null) return true;
  return activity.years.includes(yearNum);
}

/* Applies a status change for one student on one activity, immutably returning
   the next `data`. Also keeps Billing in sync: joining a paid activity adds a
   bill automatically (fee for the one term it runs); walking it back
   removes that bill again as long as it hasn't been paid yet (a paid bill is
   left alone — the office handles refunds). */
export function applyActivityStatus(data, activityId, studentId, status, confirm) {
  const activity = data.activities.find((a) => a.id === activityId);
  if (!activity) return data;
  const enrollments = data.activityEnrollments || [];
  const existing = enrollments.find((e) => e.activityId === activityId && e.studentId === studentId);
  let bills = data.bills || [];
  let billId = existing?.billId || null;
  const totalFee = activityTotalFee(activity);

  if (status === "joining" && totalFee > 0 && !billId) {
    const bill = {
      id: uid("b"),
      studentId,
      description: `Activity Fee — ${activity.title} (${termsLabel(activity)})`,
      amount: totalFee,
      dueDate: earliestDate(activity),
      status: "unpaid",
      createdDate: todayISO(),
      paidDate: null,

    };
    bills = [bill, ...bills];
    billId = bill.id;
  } else if (status !== "joining" && billId) {
    const linkedBill = bills.find((b) => b.id === billId);
    if (linkedBill && linkedBill.status !== "paid") {
      bills = bills.filter((b) => b.id !== billId);
      billId = null;
    }
  }

  const nextEnrollment = {
    id: existing?.id || uid("ae"),
    activityId,
    studentId,
    status,
    confirmed: confirm ? true : (existing?.confirmed || false),
    confirmedDate: confirm ? todayISO() : (existing?.confirmedDate || null),
    billId,
  };

  const nextEnrollments = existing
    ? enrollments.map((e) => (e.id === existing.id ? nextEnrollment : e))
    : [...enrollments, nextEnrollment];

  return { ...data, activityEnrollments: nextEnrollments, bills };
}

/* ECA only allows one active club per student — choosing a new one
   automatically releases any other club in the category first. (ASA allows
   more than one at a time, so it doesn't use this.) */
export function chooseSingleInCategory(data, category, studentId, activityId, confirm) {
  const categoryActivities = (data.activities || []).filter((a) => a.category === category);
  let next = data;
  categoryActivities.forEach((act) => {
    if (act.id !== activityId) {
      const enr = (next.activityEnrollments || []).find((e) => e.activityId === act.id && e.studentId === studentId);
      if (enr && enr.status === "joining") {
        next = applyActivityStatus(next, act.id, studentId, "not_joining", false);
      }
    }
  });
  return applyActivityStatus(next, activityId, studentId, "joining", confirm);
}

/* Enrolled count + spots left for a club, treating the given student's own
   current seat as already "theirs" so picking their existing club never
   reads as full. */
export function activitySpots(activity, enrollments, studentId) {
  const joiners = enrollments.filter((e) => e.activityId === activity.id && e.status === "joining");
  const enrolledCount = joiners.length;
  const mine = studentId ? joiners.some((e) => e.studentId === studentId) : false;
  const capacity = activity.capacity;
  const spotsLeft = capacity == null ? null : capacity - enrolledCount + (mine ? 1 : 0);
  const isFull = capacity != null && spotsLeft <= 0 && !mine;
  return { enrolledCount, spotsLeft, isFull, mine };
}

/* A teacher can only be in charge of one ECA (compulsory) club at a time.
   Returns the other club they're already assigned to, if any (excluding the
   activity currently being edited, so re-saving the same club doesn't flag
   itself). */
export function teacherEcaAssignment(activities, teacherId, excludeActivityId) {
  return (activities || []).find(
    (a) => a.category === "eca" && a.id !== excludeActivityId && (a.teacherIds || []).includes(teacherId)
  ) || null;
}
