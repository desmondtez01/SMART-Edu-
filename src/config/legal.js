/* Public legal/support links — required by both app stores and shown in the app.
   Point these at your real pages (the templates in /public are placeholders). */
const base = import.meta.env.VITE_WEB_URL || "";
export const LEGAL = {
  privacyUrl: import.meta.env.VITE_PRIVACY_URL || `${base}/privacy.html`,
  termsUrl: import.meta.env.VITE_TERMS_URL || `${base}/terms.html`,
  supportEmail: import.meta.env.VITE_SUPPORT_EMAIL || "support@skyschool.app",
};
