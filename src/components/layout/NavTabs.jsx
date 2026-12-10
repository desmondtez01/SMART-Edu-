import { useEffect, useRef } from "react";
import { tabsForUser } from "../../domain/access";
import { useT } from "../../i18n/LangContext";
import { TRANSLATIONS } from "../../i18n/translations";

export function NavTabs({ user, tab, setTab, unread, approvals }) {
  const { t } = useT();
  const navRef = useRef(null);

  // On narrow screens the tab strip scrolls sideways; keep the active tab in view
  // (e.g. after a "View all" link jumps to a tab that was off-screen).
  useEffect(() => {
    navRef.current?.querySelector(".is-active")?.scrollIntoView?.({ inline: "center", block: "nearest" });
  }, [tab]);

  const role = user.role;
  const label = (item) => (role === "parent" && TRANSLATIONS.en[`nav.${item.id}`]) ? t(`nav.${item.id}`) : item.label;
  return (
    <nav className="sm-tabs" ref={navRef} aria-label="Sections">
      {tabsForUser(user).map((item) => {
        const Icon = item.icon;
        const badge = item.id === "messages" ? unread : item.id === "approvals" ? approvals : 0;
        return (
          <button
            key={item.id}
            className={`sm-tab ${tab === item.id ? "is-active" : ""}`}
            onClick={() => setTab(item.id)}
            aria-current={tab === item.id ? "page" : undefined}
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
