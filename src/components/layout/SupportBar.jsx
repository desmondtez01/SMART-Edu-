import { LifeBuoy } from "lucide-react";

/* Shown while a platform operator is inside a school's workspace. */
export function SupportBar({ schoolName, userName, onBack }) {
  return (
    <div className="sm-support-bar" role="status">
      <LifeBuoy size={15} />
      <span>Support session — viewing <strong>{schoolName}</strong> as {userName}</span>
      <button type="button" className="sm-support-back" onClick={onBack}>Back to console</button>
    </div>
  );
}
