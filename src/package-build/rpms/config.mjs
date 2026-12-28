import path from "node:path";

export default async function loadRpmBuildConfig({
  root,
  environment,
  readEnv,
  exists,
  parseEnvFile,
}) {
  const configFile = readEnv("BUILD_CONFIG", path.join(root, "config/el10-x86_64.env"));
  if (!(await exists(configFile))) throw new Error(`build config does not exist: ${configFile}`);
  const config = { ...(await parseEnvFile(configFile)), ...environment };
  return {
    config,
    sourceDir: readEnv("SOURCE_DIR", path.join(root, "source")),
    outputDir: readEnv("OUTPUT_DIR", path.join(root, "artifacts/el10/x86_64/stable")),
    selinuxDir: readEnv("SELINUX_SOURCE_DIR", path.join(root, "selinux-source")),
    sourceRef: readEnv("SOURCE_REF", config.GLUSTER_TAG),
    sourceCommit: readEnv("SOURCE_COMMIT", ""),
  };
}
