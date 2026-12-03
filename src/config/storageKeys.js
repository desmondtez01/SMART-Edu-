/* Every storage key in the app is built here. Tenant data is namespaced by School ID, so
   one center's data can never be read through another center's key. When this moves to a
   database, `tenantDataKey(schoolId)` becomes "rows where school_id = :schoolId". */
export const NAMESPACE = "skyschool";

export const REGISTRY_KEY = `${NAMESPACE}:registry`;
export const tenantDataKey = (schoolId) => `${NAMESPACE}:tenant:${schoolId}:data`;

/* Per-browser (not shared) keys. */
export const SESSION_KEY = `${NAMESPACE}:session`;
export const LAST_SCHOOL_KEY = `${NAMESPACE}:last-school`;
export const LANG_KEY = `${NAMESPACE}:parent-lang`;
