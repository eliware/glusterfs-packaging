export default function validateCandidateConfig(settings) {
  if (!settings.format || !["rpm", "deb"].includes(settings.format))
    throw new Error("PACKAGE_FORMAT must be rpm or deb");
  for (const [key, value] of Object.entries({
    CANDIDATE_DIR: settings.candidateDir,
    WORKSPACE_DIR: settings.workspaceDir,
    TARGET_OS: settings.targetOs,
    GLUSTER_VERSION: settings.version,
    PACKAGE_VERSION: settings.packageVersion,
    CHANNEL: settings.channel,
    SOURCE_REF: settings.sourceRef,
    SOURCE_COMMIT: settings.sourceCommit,
    CONDUCTOR_RUN_ID: settings.runId,
  }))
    if (!value) throw new Error(`${key} is required`);
  if (settings.format === "deb" && !settings.suite)
    throw new Error("DEB_SUITE is required for Debian builds");
  const cacheFamily = settings.format === "rpm" ? "rhel" : settings.targetOs;
  if (!["rhel", "debian", "ubuntu"].includes(cacheFamily))
    throw new Error(`unsupported cache family: ${cacheFamily}`);
  if (!["stable", "rolling"].includes(settings.channel))
    throw new Error(`unsupported channel: ${settings.channel}`);
  return cacheFamily;
}
