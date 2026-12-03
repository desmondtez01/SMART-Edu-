import { AlertTriangle, ArrowRight, Info, Users } from "lucide-react";
import { useTenant } from "../../tenancy/TenantContext";

/* Renewal / trial / seat-limit notices. Only the school's admin and manager see these —
   teachers and parents shouldn't be shown billing information. */
export function SubscriptionBanner({ user, onOpenSubscription }) {
  const { subscription, usage } = useTenant();
  if (user.role !== "admin" && user.role !== "manager") return null;

  const notices = [];
  if (subscription.banner) notices.push({ key: "sub", ...subscription.banner });
  const nearStudents = usage && usage.studentLimit > 0 && usage.students / usage.studentLimit >= 0.9;
  if (nearStudents) {
    const full = usage.students >= usage.studentLimit;
    notices.push({
      key: "seats",
      tone: full ? "warn" : "info",
      title: full ? "Student limit reached" : "Nearing your student limit",
      message: `${usage.students} of ${usage.studentLimit} student seats used.${full ? " Upgrade to enrol more students." : ""}`,
      cta: "View plans",
      seats: true,
    });
  }
  if (notices.length === 0) return null;

  return (
    <div className="sm-banners">
      {notices.map((n) => {
        const Icon = n.seats ? Users : n.tone === "info" ? Info : AlertTriangle;
        return (
          <div key={n.key} className={`sm-sub-banner sm-tone-${n.tone}`} role="status">
            <Icon size={16} />
            <div className="sm-sub-banner-text"><strong>{n.title}</strong> <span>{n.message}</span></div>
            <button type="button" className="sm-sub-banner-cta" onClick={onOpenSubscription}>
              {n.cta} <ArrowRight size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
