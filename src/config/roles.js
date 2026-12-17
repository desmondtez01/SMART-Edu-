import { Banknote, BookOpen, CalendarCheck, CalendarDays, ClipboardList, CreditCard, GraduationCap, KeyRound, Megaphone, MessageCircle, ScrollText, ShieldCheck, Sparkles, UserCog, UserCircle2, Users, Wallet } from "lucide-react";

export const ROLE_META = {
  platform: { label: "Platform", color: "var(--ink)" },
  manager: { label: "Manager", color: "var(--rust)" },
  admin: { label: "Administrator", color: "var(--navy)" },
  teacher: { label: "Teacher", color: "var(--sage)" },
  parent: { label: "Parent", color: "var(--gold)" },
};

export const TABS_BY_ROLE = {
  manager: [
    { id: "overview", label: "Overview", icon: ClipboardList },
    { id: "students", label: "Students", icon: Users },
    { id: "parents", label: "Parents", icon: KeyRound },
    { id: "teachers", label: "Teachers", icon: UserCircle2 },
    { id: "classes", label: "Classes", icon: BookOpen },
    { id: "grades", label: "Grades", icon: GraduationCap },
    { id: "billing", label: "Billing", icon: Wallet },
    { id: "staff", label: "Staff", icon: Users },
    { id: "admins", label: "Admins", icon: UserCog },
    { id: "payroll", label: "Payroll", icon: Banknote },
    { id: "approvals", label: "Approvals", icon: ShieldCheck },
    { id: "log", label: "Log", icon: ScrollText },
    { id: "subscription", label: "Subscription", icon: CreditCard },
  ],
  admin: [
    { id: "overview", label: "Overview", icon: ClipboardList },
    { id: "students", label: "Students", icon: Users },
    { id: "parents", label: "Parents", icon: KeyRound },
    { id: "teachers", label: "Teachers", icon: UserCircle2 },
    { id: "classes", label: "Classes", icon: BookOpen },
    { id: "timetable", label: "Timetable", icon: CalendarDays },
    { id: "grades", label: "Grades", icon: GraduationCap },
    { id: "activities", label: "Activities", icon: Sparkles },
    { id: "billing", label: "Billing", icon: Wallet },
    { id: "messages", label: "Messages", icon: MessageCircle },
    { id: "announcements", label: "Announcements", icon: Megaphone },
    { id: "payroll", label: "Payroll", icon: Banknote },
    { id: "subscription", label: "Subscription", icon: CreditCard },
  ],
  teacher: [
    { id: "overview", label: "My Classes", icon: BookOpen },
    { id: "timetable", label: "Timetable", icon: CalendarDays },
    { id: "attendance", label: "Attendance", icon: CalendarCheck },
    { id: "grades", label: "Grades", icon: GraduationCap },
    { id: "messages", label: "Messages", icon: MessageCircle },
    { id: "announcements", label: "Announcements", icon: Megaphone },
  ],
  parent: [
    { id: "overview", label: "My Children", icon: Users },
    { id: "timetable", label: "Timetable", icon: CalendarDays },
    { id: "attendance", label: "Attendance", icon: CalendarCheck },
    { id: "grades", label: "Grades", icon: GraduationCap },
    { id: "activities", label: "Activities", icon: Sparkles },
    { id: "billing", label: "Billing", icon: Wallet },
    { id: "messages", label: "Messages", icon: MessageCircle },
    { id: "announcements", label: "Announcements", icon: Megaphone },
  ],
};

/* Plain labels for every page, used where a list of pages is shown (access settings). */
export const DEFAULT_TAB_LABELS = Object.fromEntries(
  Object.values(TABS_BY_ROLE).flat().map((t) => [t.id, t.label])
);

export const PORTALS = {
  manager: {
    label: "Manager",
    tagline: "Oversight & the system-wide change log",
    icon: ScrollText,
    hint: { user: "grace.okoro", pass: "admin123" },
  },
  admin: {
    label: "Admin",
    tagline: "Run the school — students, classes, staff & notices",
    icon: ClipboardList,
    hint: { user: "priya.nair", pass: "admin123" },
  },
  teacher: {
    label: "Teacher",
    tagline: "Take attendance, record grades, message your class",
    icon: BookOpen,
    hint: { user: "james.carter", pass: "teach123" },
  },
  parent: {
    label: "Parent",
    tagline: "Follow your child's attendance, grades & notices",
    icon: Users,
    hint: { user: "fatima.khan", pass: "parent123" },
  },
};
