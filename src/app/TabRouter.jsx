import { Suspense, lazy } from "react";
import { LoadingScreen } from "../components/layout/ScreenStates";
import { UpgradePrompt } from "../features/subscription/UpgradePrompt";
import { FEATURE_BY_TAB } from "../tenancy/plans";
import { useTenant } from "../tenancy/TenantContext";
import { canManagePlan, canOpenTab } from "../domain/access";
import { Card } from "../components/ui/Card";

/* Each portal is its own chunk, so a parent never downloads the admin or manager
   code (and vice versa). Shared tabs are loaded on first visit. */
const lazyNamed = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));

const ManagerApprovals = lazyNamed(() => import("../features/manager/ManagerApprovals"), "ManagerApprovals");
const ManagerLog = lazyNamed(() => import("../features/manager/ManagerLog"), "ManagerLog");
const ManagerViews = lazyNamed(() => import("../features/manager/ManagerViews"), "ManagerViews");
const AdminViews = lazyNamed(() => import("../features/admin/AdminViews"), "AdminViews");
const TeacherViews = lazyNamed(() => import("../features/teacher/TeacherViews"), "TeacherViews");
const ParentViews = lazyNamed(() => import("../features/parent/ParentViews"), "ParentViews");
const ProfilePage = lazyNamed(() => import("../features/profile/ProfilePage"), "ProfilePage");
const MessagesTab = lazyNamed(() => import("../features/messages/MessagesTab"), "MessagesTab");
const BillingTab = lazyNamed(() => import("../features/billing/BillingTab"), "BillingTab");
const ActivitiesTab = lazyNamed(() => import("../features/activities/ActivitiesTab"), "ActivitiesTab");
const SubscriptionPage = lazyNamed(() => import("../features/subscription/SubscriptionPage"), "SubscriptionPage");
const PayrollTab = lazyNamed(() => import("../features/payroll/PayrollTab"), "PayrollTab");
const TimetableTab = lazyNamed(() => import("../features/timetable/TimetableTab"), "TimetableTab");

/* Tabs whose screen is shared across roles (each handles role differences itself). */
const SHARED_TABS = {
  messages: MessagesTab,
  payroll: PayrollTab,
  billing: BillingTab,
  activities: ActivitiesTab,
  timetable: TimetableTab,
};

/* Account-management tabs a Manager shares with Admin, so a school that starts with a single
   Manager can add its own teachers, parents, students and classes without waiting for an admin. */
const MANAGER_USES_ADMIN_TABS = new Set(["students", "parents", "teachers", "classes", "grades"]);

/* Role-specific dashboards for every other tab. */
const ROLE_VIEWS = {
  manager: ManagerViews,
  admin: AdminViews,
  teacher: TeacherViews,
  parent: ParentViews,
};

export function TabRouter(props) {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <TabRoute {...props} />
    </Suspense>
  );
}

function TabRoute({ tab, setTab, data, persist, user, onSignOut }) {
  const { hasFeature } = useTenant();
  const isHead = user.role === "admin" || user.role === "manager";
  if (!canOpenTab(user, tab)) {
    return <Card title="No access" eyebrow="Restricted page"><p className="sm-subtle">You don't have access to this page. Ask your school Manager if you need it.</p></Card>;
  }
  if (tab === "subscription") return <SubscriptionPage readOnly={!canManagePlan(user)} />;
  if (tab === "payroll" && !isHead) return null;
  const feature = FEATURE_BY_TAB[tab];
  if (feature && !hasFeature(feature)) {
    return <UpgradePrompt feature={feature} user={user} onOpenSubscription={() => setTab("subscription")} />;
  }
  if (tab === "approvals" && user.role === "manager") {
    return <ManagerApprovals data={data} persist={persist} user={user} />;
  }
  if (tab === "profile") {
    return <ProfilePage user={user} data={data} persist={persist} onBack={() => setTab("overview")} onAccountDeleted={onSignOut} />;
  }
  if (tab === "log") {
    return <ManagerLog data={data} user={user} />;
  }
  if (user.role === "manager" && MANAGER_USES_ADMIN_TABS.has(tab)) {
    return <AdminViews tab={tab} data={data} persist={persist} user={user} setTab={setTab} />;
  }
  const Shared = SHARED_TABS[tab];
  if (Shared) {
    return <Shared data={data} persist={persist} user={user} />;
  }
  const RoleView = ROLE_VIEWS[user.role];
  return <RoleView tab={tab} data={data} persist={persist} user={user} setTab={setTab} />;
}
