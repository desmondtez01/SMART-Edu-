import { useState } from "react";
import { TabRouter } from "./app/TabRouter";
import { DeleteGuardProvider } from "./components/DeleteGuard";
import { MessageAlert } from "./components/layout/MessageAlert";
import { NavTabs } from "./components/layout/NavTabs";
import { ErrorScreen, LoadingScreen, SaveErrorBanner } from "./components/layout/ScreenStates";
import { Shell } from "./components/layout/Shell";
import { TopBar } from "./components/layout/TopBar";
import { pendingRequestCount } from "./domain/changeRequests";
import { unreadCountFor } from "./domain/messaging";
import { ForcePasswordChange } from "./features/auth/ForcePasswordChange";
import { LoginScreen } from "./features/auth/LoginScreen";
import { useAuditedPersist } from "./hooks/useAuditedPersist";
import { useDocumentMeta } from "./hooks/useDocumentMeta";
import { useEscapeToCloseModal } from "./hooks/useEscapeToCloseModal";
import { useParentLang } from "./hooks/useParentLang";
import { useSchoolData } from "./hooks/useSchoolData";
import { useSession } from "./hooks/useSession";
import { LangContext, makeT } from "./i18n/LangContext";
import { LANGUAGES } from "./i18n/languages";
import { setDateLocale } from "./lib/dates";

export default function App() {
  const { data, status, persist, saveError, dismissSaveError } = useSchoolData();
  const { user: currentUser, checked, signIn, signOut } = useSession(data?.users);
  const [tab, setTab] = useState("overview");
  const [parentLang, setParentLang] = useParentLang();
  const auditedPersist = useAuditedPersist(data, currentUser, persist);
  useEscapeToCloseModal();

  // Only parents get a translated UI; everyone else is always English.
  const effectiveLang = currentUser?.role === "parent" ? parentLang : "en";
  useDocumentMeta({ lang: effectiveLang, role: currentUser?.role, tab });

  if (status === "error") {
    return (
      <Shell>
        <ErrorScreen onRetry={() => window.location.reload()} />
      </Shell>
    );
  }

  if (status === "loading" || !data || !checked) {
    return (
      <Shell>
        <LoadingScreen />
      </Shell>
    );
  }

  if (!currentUser) {
    return (
      <Shell>
        <LoginScreen users={data.users} onLogin={(id) => { signIn(id); setTab("overview"); }} />
      </Shell>
    );
  }

  /* A brand-new account still carries the temporary password the office set.
     Nothing else in the app is reachable until it's replaced. */
  if (currentUser.mustChangePassword) {
    return (
      <Shell>
        <ForcePasswordChange
          user={currentUser}
          data={data}
          persist={auditedPersist}
          onDone={() => setTab("overview")}
          onLogout={signOut}
        />
      </Shell>
    );
  }

  const t = makeT(effectiveLang);
  setDateLocale(LANGUAGES[effectiveLang].dateLocale);
  const unread = unreadCountFor(data, currentUser);
  const pendingApprovals = currentUser.role === "manager" ? pendingRequestCount(data) : 0;

  return (
    <LangContext.Provider value={{ lang: effectiveLang, t, setLang: setParentLang }}>
      <DeleteGuardProvider user={currentUser}>
        <Shell>
          <TopBar user={currentUser} onLogout={signOut} onOpenProfile={() => setTab("profile")} />
          <SaveErrorBanner message={saveError} onDismiss={dismissSaveError} />
          <NavTabs role={currentUser.role} tab={tab} setTab={setTab} unread={unread} approvals={pendingApprovals} />
          <MessageAlert data={data} user={currentUser} onOpen={() => setTab("messages")} active={tab === "messages"} />
          <main className="sm-main">
            <TabRouter tab={tab} setTab={setTab} data={data} persist={auditedPersist} user={currentUser} />
          </main>
        </Shell>
      </DeleteGuardProvider>
    </LangContext.Provider>
  );
}
