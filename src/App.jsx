import { useCallback, useEffect, useMemo, useState } from "react";
import { TabRouter } from "./app/TabRouter";
import { DeleteGuardProvider } from "./components/DeleteGuard";
import { MessageAlert } from "./components/layout/MessageAlert";
import { NavTabs } from "./components/layout/NavTabs";
import { ErrorScreen, LoadingScreen, SaveErrorBanner } from "./components/layout/ScreenStates";
import { Shell } from "./components/layout/Shell";
import { SupportBar } from "./components/layout/SupportBar";
import { TopBar } from "./components/layout/TopBar";
import { pendingRequestCount } from "./domain/changeRequests";
import { unreadCountFor } from "./domain/messaging";
import { ForcePasswordChange } from "./features/auth/ForcePasswordChange";
import { LoginScreen } from "./features/auth/LoginScreen";
import { RegisterSchoolScreen } from "./features/onboarding/RegisterSchoolScreen";
import { PlatformConsole } from "./features/platform/PlatformConsole";
import { SubscriptionBanner } from "./features/subscription/SubscriptionBanner";
import { SubscriptionGate } from "./features/subscription/SubscriptionGate";
import { useAuditedPersist } from "./hooks/useAuditedPersist";
import { useDocumentMeta } from "./hooks/useDocumentMeta";
import { useEscapeToCloseModal } from "./hooks/useEscapeToCloseModal";
import { useParentLang } from "./hooks/useParentLang";
import { useRegistry } from "./hooks/useRegistry";
import { useSchoolData } from "./hooks/useSchoolData";
import { useSession } from "./hooks/useSession";
import { LangContext, makeT } from "./i18n/LangContext";
import { LANGUAGES } from "./i18n/languages";
import { setDateLocale } from "./lib/dates";
import { PLATFORM_ID } from "./tenancy/schoolId";
import { TenantProvider } from "./tenancy/TenantContext";
import { TenantView } from "./tenancy/TenantView";
import { renewPatch } from "./tenancy/subscription";

const initialSchoolFromUrl = () => {
  try { return new URLSearchParams(window.location.search).get("school") || ""; } catch { return ""; }
};

export default function App() {
  const { registry, status: registryStatus, updateSchool, addSchool } = useRegistry();
  const { session, checked, startSession, endSession } = useSession();
  const [authView, setAuthView] = useState("login"); // "login" | "register"
  const [tab, setTab] = useState("overview");
  const [parentLang, setParentLang] = useParentLang();
  useEscapeToCloseModal();

  const isPlatform = session?.schoolId === PLATFORM_ID;
  const school = useMemo(
    () => (session && !isPlatform ? registry?.schools.find((s) => s.schoolId === session.schoolId) ?? null : null),
    [registry, session, isPlatform]
  );
  const platformAdmin = isPlatform ? registry?.platformAdmins.find((a) => a.id === session.userId) ?? null : null;

  const { data, status, persist, saveError, dismissSaveError } = useSchoolData(school);
  const currentUser = data && school ? data.users.find((u) => u.id === session?.userId) ?? null : null;
  const auditedPersist = useAuditedPersist(data, currentUser, persist);

  // A stored session that points at a school/account that no longer exists is dropped.
  const sessionOrphaned =
    !!session && !!registry && (isPlatform ? !platformAdmin : !school || (status === "ready" && data?.schoolId === school.schoolId && !currentUser));
  useEffect(() => { if (sessionOrphaned) endSession(); }, [sessionOrphaned, endSession]);

  const actions = useMemo(
    () => ({
      renew: (choice) => updateSchool(session.schoolId, (s) => renewPatch(s, choice)),
      patch: (patch) => updateSchool(session.schoolId, patch),
    }),
    [updateSchool, session?.schoolId]
  );

  const signedIn = useCallback(async (next) => { setTab("overview"); setAuthView("login"); await startSession(next); }, [startSession]);
  const backToConsole = useCallback(() => {
    if (session?.support) { setTab("overview"); startSession({ schoolId: PLATFORM_ID, userId: session.support.platformUserId }); }
  }, [session, startSession]);
  const leave = session?.support ? backToConsole : endSession;

  // Only parents get a translated UI; everyone else is always English.
  const effectiveLang = currentUser?.role === "parent" ? parentLang : "en";
  useDocumentMeta({ lang: effectiveLang, role: currentUser?.role, tab, schoolName: school?.schoolName });

  if (registryStatus === "error") {
    return <Shell><ErrorScreen onRetry={() => window.location.reload()} /></Shell>;
  }
  if (registryStatus === "loading" || !registry || !checked || sessionOrphaned) {
    return <Shell><LoadingScreen /></Shell>;
  }

  if (!session) {
    return (
      <Shell>
        {authView === "register" ? (
          <RegisterSchoolScreen registry={registry} addSchool={addSchool} onBack={() => setAuthView("login")} onOpenWorkspace={signedIn} />
        ) : (
          <LoginScreen registry={registry} initialSchoolId={initialSchoolFromUrl()} onSignedIn={signedIn} onRegister={() => setAuthView("register")} />
        )}
      </Shell>
    );
  }

  if (isPlatform) {
    return (
      <Shell>
        <PlatformConsole
          registry={registry}
          admin={platformAdmin}
          updateSchool={updateSchool}
          addSchool={addSchool}
          onOpenWorkspace={signedIn}
          onSignOut={endSession}
        />
      </Shell>
    );
  }

  if (status === "error") {
    return <Shell><ErrorScreen onRetry={() => window.location.reload()} /></Shell>;
  }
  if (status !== "ready" || !data || data.schoolId !== school.schoolId || !currentUser) {
    return <Shell><LoadingScreen /></Shell>;
  }

  const supportBar = session.support
    ? <SupportBar schoolName={school.schoolName} userName={currentUser.name} onBack={backToConsole} />
    : null;

  /* A brand-new account still carries the temporary password the office set.
     Nothing else in the app is reachable until it's replaced (not during support access). */
  if (currentUser.mustChangePassword && !session.support) {
    return (
      <Shell>
        <ForcePasswordChange user={currentUser} data={data} persist={auditedPersist} onDone={() => setTab("overview")} onLogout={endSession} />
      </Shell>
    );
  }

  const t = makeT(effectiveLang);
  setDateLocale(LANGUAGES[effectiveLang].dateLocale);
  const unread = unreadCountFor(data, currentUser);
  const pendingApprovals = currentUser.role === "manager" ? pendingRequestCount(data) : 0;

  return (
    <TenantProvider school={school} data={data} actions={actions}>
      <TenantView
        blockedGate={
          <Shell>
            {supportBar}
            <SubscriptionGate user={currentUser} onSignOut={leave} />
          </Shell>
        }
      >
        <LangContext.Provider value={{ lang: effectiveLang, t, setLang: setParentLang }}>
          <DeleteGuardProvider user={currentUser}>
            <Shell>
              {supportBar}
              <TopBar user={currentUser} onLogout={leave} onOpenProfile={() => setTab("profile")} />
              <SubscriptionBanner user={currentUser} onOpenSubscription={() => setTab("subscription")} />
              <SaveErrorBanner message={saveError} onDismiss={dismissSaveError} />
              <NavTabs role={currentUser.role} tab={tab} setTab={setTab} unread={unread} approvals={pendingApprovals} />
              <MessageAlert data={data} user={currentUser} onOpen={() => setTab("messages")} active={tab === "messages"} />
              <main className="sm-main">
                <TabRouter tab={tab} setTab={setTab} data={data} persist={auditedPersist} user={currentUser} />
              </main>
            </Shell>
          </DeleteGuardProvider>
        </LangContext.Provider>
      </TenantView>
    </TenantProvider>
  );
}
