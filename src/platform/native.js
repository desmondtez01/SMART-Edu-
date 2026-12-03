/* Where is the app running? The same build is used as a website, an iOS app and an Android app
   (Capacitor wraps `dist/`). A few things must differ in the store apps — see STORE_LAUNCH.md:
   - no operator console (operators use the website only)
   - no plan purchase / school registration with payment (Apple & Google billing rules);
     the app signs in to schools that already exist and points to the website for plans. */

/* Decided once at startup: Capacitor injects its bridge before the page scripts run, and the answer
   can't change while the app is open. */
const NATIVE = typeof window !== "undefined" && !!window.Capacitor?.isNativePlatform?.();
const PLATFORM = NATIVE ? window.Capacitor.getPlatform() : "web";

/** True inside the iOS/Android shell. Reads Capacitor's global so the web build needs no import. */
export const isNativeApp = () => NATIVE;

export const platformName = () => PLATFORM;

/** Website where schools register and manage plans (used by the store apps). */
export const WEB_URL = import.meta.env.VITE_WEB_URL || "https://skyschool.app";
