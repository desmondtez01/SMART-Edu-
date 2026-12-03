import { createContext, useContext, useMemo } from "react";
import { checkSeat, evaluateSubscription, hasFeature, seatUsage } from "./subscription";

/* The current school ("tenant"): its registry record, evaluated subscription and seat
   usage. Components read it through useTenant() instead of reaching into the registry,
   so the source (registry document today, API/JWT claims later) can change in one place. */

const DEFAULT_TENANT = {
  school: null,
  schoolId: null,
  schoolName: "SKYschool",
  subscription: null,
  usage: null,
  checkSeat: () => ({ ok: true }),
  hasFeature: () => true,
  actions: {},
};

const TenantContext = createContext(DEFAULT_TENANT);

export function TenantProvider({ school, data, actions, children }) {
  const value = useMemo(() => {
    const subscription = evaluateSubscription(school);
    return {
      school,
      schoolId: school.schoolId,
      schoolName: school.schoolName,
      subscription,
      usage: seatUsage(school, data),
      checkSeat: (kind) => checkSeat(school, data, kind),
      hasFeature: (feature) => hasFeature(school, feature),
      actions,
    };
  }, [school, data, actions]);
  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
}

export const useTenant = () => useContext(TenantContext);
