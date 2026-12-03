import { AdminActivities } from "./AdminActivities";
import { ParentActivities } from "./ParentActivities";

export function ActivitiesTab({ data, persist, user }) {
  if (user.role === "admin") return <AdminActivities data={data} persist={persist} />;
  if (user.role === "parent") return <ParentActivities data={data} persist={persist} user={user} />;
  return null;
}
