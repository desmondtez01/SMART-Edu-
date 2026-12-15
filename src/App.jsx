import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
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
import { RegisterSchoolScreen } from "./features/onboarding/RegisterSchoolScreen";
import { OperatorLogin } from "./features/operator/OperatorLogin";
import { SubscriptionBanner } from "./features/subscription/SubscriptionBanner";
import { SubscriptionGate } from "./features/subscription/SubscriptionGate";
import { useAuditedPersist } from "./hooks/useAuditedPersist";
import { useDocumentMeta } from "./hooks/useDocumentMeta";
import { useEscapeToCloseModal } from "./hooks/useEscapeToCloseModal";
import { useParentLang } from "./hooks/useParentLang";
import { useOperatorSession } from "./hooks/useOperatorSession";
import { useRegistry } from "./hooks/useRegistry";
import { useSchoolData } from "./hooks/useSchoolData";
import { useSession } from "./hooks/useSession";
import { LangContext, makeT } from "./i18n/LangContext";
import { LANGUAGES } from "./i18n/languages";
import { setDateLocale } from "./lib/dates";
import { isNativeApp } from "./platform/native";
import { isMember } from "./services/authService";
import { TenantProvider } from "./tenancy/TenantContext";
import { TenantView } from "./tenancy/TenantView";
import { hasFeature, renewPatch } from "./tenancy/subscription";
import { syncPayrollEmployees } from "./domain/payrollSync";
import { useDueBilling } from "./features/billing/useDueBilling";

/* The operator console is its own chunk — school users never download it. */
const OperatorConsole = lazy(() => import("./features/operator/OperatorConsole").then((m) => ({ default: m.OperatorConsole })));

const initialSchoolFromUrl = () => {
  try { return new URLSearchParams(window.location.search).get("school") || ""; } catch { return ""; }
};

/* The operator console lives at /#/operator — a separate entry that is not linked from the school login. */
/* Never available inside the store apps. */
const isOperatorHash = (hash) => !isNativeApp() && /^#\/operator\/?$/.test(hash);

function useOperatorRoute() {
  const [on, setOn] = useState(() => isOperatorHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setOn(isOperatorHash(window.location.hash));
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return on;
}

export default function App() {
  const operatorRoute = useOperatorRoute();
  const { registry, status: registryStatus, updateSchool, addSchool, mutate } = useRegistry();
  const operatorSession = useOperatorSession();
  const { session, checked, startSession, endSession } = useSession();
  const [authView, setAuthView] = useState("login"); // "login" | "register"
  const [tab, setTab] = useState("overview");
  const [parentLang, setParentLang] = useParentLang();
  useEscapeToCloseModal();

  const school = useMemo(
    () => (session ? registry?.schools.find((s) => s.schoolId === session.schoolId) ?? null : null),
    [registry, session]
  );
  const operator = operatorSession.session ? registry?.platformAdmins.find((a) => a.id === operatorSession.session.operatorId) ?? null : null;

  const { data, status, persist, saveError, dismissSaveError } = useSchoolData(school);
  // Membership: the session's user must exist in THIS school's data and carry this school's ID.
  const sessionUser = data && school ? data.users.find((u) => u.id === session?.userId) ?? null : null;
  const currentUser = isMember(sessionUser, school) ? sessionUser : null;
  const basePersist = useAuditedPersist(data, currentUser, persist);
  // Schools with Payroll keep a payroll record for every staff member automatically.
  const auditedPersist = useCallback(
    (next) => basePersist(school && hasFeature(school, "payroll") ? syncPayrollEmployees(next) : next),
    [basePersist, school]
  );

  // Fee plans: issue due invoices on load / periodically, only against THIS school's own, fully loaded data.
  useDueBilling({
    data, persist: auditedPersist, user: currentUser,
    enabled: !!school && status === "ready" && data?.schoolId === school.schoolId && hasFeature(school, "billing"),
    issueInvoices: !!school && hasFeature(school, "billingInvoice"),
  });

  // A stored session that points at a school/account that no longer exists is dropped.
  const sessionOrphaned =
    !!session && !!registry && (!school || (status === "ready" && data?.schoolId === school.schoolId && !currentUser));
  useEffect(() => { if (sessionOrphaned) endSession(); }, [sessionOrphaned, endSession]);

  const actions = useMemo(
    () => ({
      renew: (choice) => updateSchool(session.schoolId, (s) => renewPatch(s, choice)),
      patch: (patch) => updateSchool(session.schoolId, patch),
    }),
    [updateSchool, session?.schoolId]
  );

  const signedIn = useCallback(async (next) => { setTab("overview"); setAuthView("login"); await startSession(next); }, [startSession]);

  // Only parents get a translated UI; everyone else is always English.
  const effectiveLang = currentUser?.role === "parent" ? parentLang : "en";
  useDocumentMeta({ lang: effectiveLang, role: currentUser?.role, tab, schoolName: school?.schoolName });

  if (registryStatus === "error") {
    return <Shell><ErrorScreen onRetry={() => window.location.reload()} /></Shell>;
  }
  if (registryStatus === "loading" || !registry || !checked || !operatorSession.checked || sessionOrphaned) {
    return <Shell><LoadingScreen /></Shell>;
  }

  if (operatorRoute) {
    return (
      <Shell>
        {operator ? (
          <Suspense fallback={<LoadingScreen />}>
            <OperatorConsole registry={registry} operator={operator} mutate={mutate} onSignOut={operatorSession.end} />
          </Suspense>
        ) : (
          <OperatorLogin registry={registry} onSignedIn={operatorSession.start} />
        )}
      </Shell>
    );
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

  if (status === "error") {
    return <Shell><ErrorScreen onRetry={() => window.location.reload()} /></Shell>;
  }
  if (status !== "ready" || !data || data.schoolId !== school.schoolId || !currentUser) {
    return <Shell><LoadingScreen /></Shell>;
  }

  /* A brand-new account still carries the temporary password the office set.
     Nothing else in the app is reachable until it's replaced. */
  if (currentUser.mustChangePassword) {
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
            <SubscriptionGate user={currentUser} onSignOut={endSession} />
          </Shell>
        }
      >
        <LangContext.Provider value={{ lang: effectiveLang, t, setLang: setParentLang }}>
          <DeleteGuardProvider user={currentUser}>
            <Shell>
              <TopBar user={currentUser} onLogout={endSession} onOpenProfile={() => setTab("profile")} />
              <SubscriptionBanner user={currentUser} onOpenSubscription={() => setTab("subscription")} />
              <SaveErrorBanner message={saveError} onDismiss={dismissSaveError} />
              <NavTabs user={currentUser} tab={tab} setTab={setTab} unread={unread} approvals={pendingApprovals} />
              <MessageAlert data={data} user={currentUser} onOpen={() => setTab("messages")} active={tab === "messages"} />
              <main className="sm-main">
                <TabRouter tab={tab} setTab={setTab} data={data} persist={auditedPersist} user={currentUser} onSignOut={endSession} />
              </main>
            </Shell>
          </DeleteGuardProvider>
        </LangContext.Provider>
      </TenantView>
    </TenantProvider>
  );
}
