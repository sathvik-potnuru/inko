import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  name: "Inko",
  slug: "inko",
  version: "0.1.0",
  scheme: "inko",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  android: {
    package: "com.inko.gym",
    adaptiveIcon: { foregroundImage: "./assets/adaptive-icon.png", backgroundColor: "#000000" },
  },
  ios: { bundleIdentifier: "com.inko.gym", supportsTablet: false },
  web: { output: "static", favicon: "./assets/favicon.png" },
  plugins: ["expo-router", "expo-font", "expo-status-bar"],
  // The website serves the web app from a folder. Set only by that build.
  experiments: { baseUrl: process.env.INKO_WEB_BASE ?? "" },
};

export default config;
