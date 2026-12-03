import { AdminOverviewTab } from "./tabs/AdminOverviewTab";
import { AdminStudentsTab } from "./tabs/AdminStudentsTab";
import { AdminClassesTab } from "./tabs/AdminClassesTab";
import { AdminTeachersTab } from "./tabs/AdminTeachersTab";
import { AdminGradesTab } from "./tabs/AdminGradesTab";
import { AdminParentsTab } from "./tabs/AdminParentsTab";
import { AdminAnnouncementsTab } from "./tabs/AdminAnnouncementsTab";
import { useFixedAssessmentSync } from "./useFixedAssessmentSync";

/* Admin portal dispatcher. Each tab is its own component that owns its state, so
   form drafts and filters reset when you leave a tab (as they already did when
   navigating to Billing, Messages and the other shared tabs). */
const TAB_VIEWS = {
  overview: AdminOverviewTab,
  students: AdminStudentsTab,
  classes: AdminClassesTab,
  teachers: AdminTeachersTab,
  grades: AdminGradesTab,
  parents: AdminParentsTab,
  announcements: AdminAnnouncementsTab,
};

export function AdminViews({ tab, data, persist, setTab, user }) {
  useFixedAssessmentSync(data, persist);
  const View = TAB_VIEWS[tab];
  if (!View) return null;
  return <View data={data} persist={persist} setTab={setTab} user={user} />;
}
