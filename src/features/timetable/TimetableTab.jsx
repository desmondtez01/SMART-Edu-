import { AdminTimetable } from "./AdminTimetable";
import { ParentTimetable } from "./ParentTimetable";
import { TeacherTimetable } from "./TeacherTimetable";

export function TimetableTab({ data, persist, user }) {
  if (user.role === "admin") return <AdminTimetable data={data} persist={persist} />;
  if (user.role === "teacher") return <TeacherTimetable data={data} user={user} />;
  if (user.role === "parent") return <ParentTimetable data={data} user={user} />;
  return null;
}
