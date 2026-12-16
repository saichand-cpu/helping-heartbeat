import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "in.humanlink.app",
  appName: "HumanLink",
  // Vite/TanStack production build outputs the installable web assets here.
  webDir: ".output/public",
  bundledWebRuntime: false,
  plugins: {
    FirebaseMessaging: {
      presentationOptions: ["badge", "sound", "alert"],
    },
  },
};

export default config;
