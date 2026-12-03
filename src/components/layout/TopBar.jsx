import { Globe, LogOut, School } from "lucide-react";
import { ROLE_META } from "../../config/roles";
import { useT } from "../../i18n/LangContext";
import { LANGUAGES } from "../../i18n/languages";

export function TopBar({ user, onLogout, onOpenProfile }) {
  const { lang, t, setLang } = useT();
  const meta = ROLE_META[user.role];
  const isParent = user.role === "parent";
  const roleLabel = isParent ? t("role.parent") : meta.label;
  return (
    <header className="sm-topbar">
      <div className="sm-brand">
        <School size={20} strokeWidth={1.75} />
        <span>Greenford School</span>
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
