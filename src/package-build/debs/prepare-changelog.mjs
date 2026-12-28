import updateDebChangelog from "./changelog.mjs";

export default async function prepareDebChangelog({ sourceDir, config, readEnv, read, write }) {
  const packageVersion = readEnv("DEB_PACKAGE_VERSION", config.DEB_PACKAGE_VERSION);
  await updateDebChangelog({ sourceDir, packageVersion, read, write });
}
