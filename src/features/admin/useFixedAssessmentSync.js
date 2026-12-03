import { useEffect, useMemo } from "react";
import { syncFixedAssessments } from "../../domain/assessments";

/* Every subject each teacher is assigned to gets its 3 fixed assessment slots
   (2 CA + 1 exam) per term automatically. Lives in the admin shell, not a tab, so it
   keeps running whichever admin tab is open. */
export function useFixedAssessmentSync(data, persist) {
  const teacherAssignmentSignature = useMemo(
    () => JSON.stringify(
      (data.users || [])
        .filter((u) => u.role === "teacher")
        .map((u) => ({ id: u.id, subjects: u.subjects || [], years: u.years || [] }))
    ),
    [data.users]
  );

  useEffect(() => {
    const next = syncFixedAssessments(data);
    if (next !== (data.assessments || [])) {
      persist({ ...data, assessments: next });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teacherAssignmentSignature, data.academicYear]);
}
