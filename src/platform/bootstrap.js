import { isNativeApp } from "./native";

/* One-time native shell setup: status bar, splash screen and the Android back button.
   A no-op on the web. Plugins are imported lazily so the website never downloads them. */
export async function bootstrapNative() {
  if (!isNativeApp()) return;
  document.documentElement.classList.add("sm-native");
  try {
    const [{ StatusBar, Style }, { SplashScreen }, { App }] = await Promise.all([
      import("@capacitor/status-bar"),
      import("@capacitor/splash-screen"),
      import("@capacitor/app"),
    ]);
    await StatusBar.setStyle({ style: Style.Light });
    await SplashScreen.hide();
    App.addListener("backButton", ({ canGoBack }) => {
      if (canGoBack) window.history.back();
      else App.exitApp();
    });
  } catch (e) {
    console.warn("Native bootstrap skipped:", e);
  }
}
