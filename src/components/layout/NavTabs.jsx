import { TABS_BY_ROLE } from "../../config/roles";
import { useT } from "../../i18n/LangContext";
import { TRANSLATIONS } from "../../i18n/translations";

export function NavTabs({ role, tab, setTab, unread, approvals }) {
  const { t } = useT();
  const label = (item) => (role === "parent" && TRANSLATIONS.en[`nav.${item.id}`]) ? t(`nav.${item.id}`) : item.label;
  return (
    <nav className="sm-tabs">
      {TABS_BY_ROLE[role].map((item) => {
        const Icon = item.icon;
        const badge = item.id === "messages" ? unread : item.id === "approvals" ? approvals : 0;
        return (
          <button
            key={item.id}
            className={`sm-tab ${tab === item.id ? "is-active" : ""}`}
            onClick={() => setTab(item.id)}
          >
            <Icon size={15} strokeWidth={1.75} />
            {label(item)}
            {badge > 0 && <span className="sm-tab-badge">{badge > 9 ? "9+" : badge}</span>}
          </button>
        );
      })}
    </nav>
  );
}
