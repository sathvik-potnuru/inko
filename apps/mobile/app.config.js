// Expo reads app.json first and passes it here. Without INKO_VARIANT nothing changes, so
// the released app is exactly what app.json says.
//
// INKO_VARIANT=test makes "Inko Test": a second app that installs beside the real one.
// Android tells apps apart by their package, so this one has its own data and can never
// replace a person's real Inko or touch their workouts.

/**
 * @param {{ config: import('expo/config').ExpoConfig }} context app.json, already read
 * @returns {import('expo/config').ExpoConfig} the settings to build with
 */
module.exports = ({ config }) => {
  const variant = process.env.INKO_VARIANT;
  if (!variant) return config;
  // A spelling mistake must not quietly build the real app.
  if (variant !== "test") throw new Error(`INKO_VARIANT can only be "test", not "${variant}"`);

  // Android refuses to install an older number over a newer one, so each build needs a higher one.
  const versionCode = Number(process.env.INKO_VERSION_CODE || 1);
  if (!Number.isInteger(versionCode) || versionCode < 1) throw new Error("INKO_VERSION_CODE must be a whole number from 1");

  return {
    ...config,
    name: "Inko Test",
    // Its own links, or Android would ask which of the two apps should open inko://.
    scheme: "inko-test",
    android: { ...config.android, package: `${config.android.package}.test`, versionCode },
  };
};
