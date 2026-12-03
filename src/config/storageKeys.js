/* Every storage key in the app is built here. Tenant data is namespaced by School ID, so
   one center's data can never be read through another center's key. When this moves to a
   database, `tenantDataKey(schoolId)` becomes "rows where school_id = :schoolId". */
export const NAMESPACE = "skyschool";

export const REGISTRY_KEY = `${NAMESPACE}:registry`;
export const tenantDataKey = (schoolId) => `${NAMESPACE}:tenant:${schoolId}:data`;
/* One restore point per school, written by operator data migrations before they apply. */
export const tenantBackupKey = (schoolId) => `${NAMESPACE}:tenant:${schoolId}:backup`;

/* Per-browser (not shared) keys. */
export const SESSION_KEY = `${NAMESPACE}:session`;
export const OPERATOR_SESSION_KEY = `${NAMESPACE}:operator-session`;
export const RECENT_SCHOOLS_KEY = `${NAMESPACE}:recent-school-ids`;
export const LANG_KEY = `${NAMESPACE}:parent-lang`;
