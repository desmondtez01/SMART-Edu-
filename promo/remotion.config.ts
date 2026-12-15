import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.setConcurrency(2);
// Offline / sandboxed machines: point at an installed Chrome/Chromium instead of letting Remotion download one.
//   REMOTION_BROWSER=/path/to/chromium npm run render
if (process.env.REMOTION_BROWSER) Config.setBrowserExecutable(process.env.REMOTION_BROWSER);
