import { Globe, LogOut } from "lucide-react";
import { PlanBadge, StatusBadge } from "../ui/PlanBadge";
import { SyncBadge } from "../ui/SyncBadge";
import { Wordmark } from "../ui/Wordmark";
import { ROLE_META } from "../../config/roles";
import { useT } from "../../i18n/LangContext";
import { LANGUAGES } from "../../i18n/languages";
import { useTenant } from "../../tenancy/TenantContext";

export function TopBar({ user, onLogout, onOpenProfile }) {
  const { lang, t, setLang } = useT();
  const { school, subscription } = useTenant();
  const meta = ROLE_META[user.role];
  const isParent = user.role === "parent";
  const roleLabel = isParent ? t("role.parent") : meta.label;
  return (
    <header className="sm-topbar">
      <div className="sm-brand">
        <Wordmark />
        <span className="sm-workspace-chip" title={`${school.schoolName} · ${school.schoolId}`}>
          <span className="sm-workspace-name">{school.schoolName}</span>
          <span className="sm-mono sm-workspace-id">{school.schoolId}</span>
        </span>
        {user.role !== "parent" && user.role !== "teacher" && (
          <span className="sm-badge-row"><PlanBadge plan={school.plan} /><StatusBadge status={subscription.status} /></span>
        )}
        {user.role !== "parent" && <SyncBadge />}
      </div>
      <div className="sm-user">
        {isParent && (
          <label className="sm-lang-switch" title={t("lang.choose")}>
            <Globe size={15} strokeWidth={1.75} />
            <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label={t("lang.choose")}>
              {Object.entries(LANGUAGES).map(([code, l]) => (
                <option key={code} value={code}>{l.native}</option>
              ))}
            </select>
          </label>
        )}
        <span className="sm-role-chip" style={{ "--chip": meta.color }}>{roleLabel}</span>
        <button className="sm-user-btn" onClick={onOpenProfile} title={t("profile.title")}>
          <span className="sm-avatar sm-avatar-sm" style={{ "--chip": meta.color }}>
            {user.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
          </span>
          <span className="sm-user-name">{user.name}</span>
        </button>
        <button className="sm-icon-btn" onClick={onLogout} title={t("action.logout")}>
          <LogOut size={17} strokeWidth={1.75} />
        </button>
      </div>
    </header>
  );
}
