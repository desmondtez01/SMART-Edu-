import { ManagerApprovals } from "../features/manager/ManagerApprovals";
import { ManagerLog } from "../features/manager/ManagerLog";
import { ManagerViews } from "../features/manager/ManagerViews";
import { AdminViews } from "../features/admin/AdminViews";
import { TeacherViews } from "../features/teacher/TeacherViews";
import { ParentViews } from "../features/parent/ParentViews";
import { ProfilePage } from "../features/profile/ProfilePage";
import { MessagesTab } from "../features/messages/MessagesTab";
import { BillingTab } from "../features/billing/BillingTab";
import { ActivitiesTab } from "../features/activities/ActivitiesTab";
import { TimetableTab } from "../features/timetable/TimetableTab";

/* Tabs whose screen is shared across roles (each handles role differences itself). */
const SHARED_TABS = {
  messages: MessagesTab,
  billing: BillingTab,
  activities: ActivitiesTab,
  timetable: TimetableTab,
};

/* Role-specific dashboards for every other tab. */
const ROLE_VIEWS = {
  manager: ManagerViews,
  admin: AdminViews,
  teacher: TeacherViews,
  parent: ParentViews,
};

export function TabRouter({ tab, setTab, data, persist, user }) {
  if (tab === "approvals" && user.role === "manager") {
    return <ManagerApprovals data={data} persist={persist} user={user} />;
  }
  if (tab === "profile") {
    return <ProfilePage user={user} data={data} persist={persist} onBack={() => setTab("overview")} />;
  }
  if (tab === "log") {
    return <ManagerLog data={data} user={user} />;
  }
  const Shared = SHARED_TABS[tab];
  if (Shared) {
    return <Shared data={data} persist={persist} user={user} />;
  }
  const RoleView = ROLE_VIEWS[user.role];
  return <RoleView tab={tab} data={data} persist={persist} user={user} setTab={setTab} />;
}
