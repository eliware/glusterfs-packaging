import path from "node:path";

export default async function resolveDebBuildConfig({
  root,
  environment,
  readEnv,
  readConfig,
  execute,
}) {
  const configFile = readEnv("BUILD_CONFIG", path.join(root, "config/debian-bookworm-amd64.env"));
  const config = {
    ...(await readConfig(configFile)),
    ...environment,
  };
  const target = config.TARGET_OS;
  const suite = config.DEB_SUITE;
  if (!target || !suite) throw new Error("TARGET_OS and DEB_SUITE are required");
  const workspace = readEnv("WORKSPACE_ROOT", "/workspaces/" + target + "-" + suite);
  const sourceDir = readEnv("SOURCE_DIR", path.join(workspace, "source"));
  const outputDir = readEnv(
    "OUTPUT_DIR",
    path.join(
      root,
      "artifacts",
      target,
      suite,
      config.TARGET_ARCH,
      config.GLUSTER_VERSION || "11.2",
    ),
  );
  const sourceRef = readEnv("SOURCE_REF", config.GLUSTER_TAG || "v11.2");
  const jobs = readEnv(
    "JOBS",
    String(
      (
        await execute("nproc", [], {
          capture: true,
        })
      ).stdout.trim(),
    ),
  );
  return { config, target, suite, workspace, sourceDir, outputDir, sourceRef, jobs };
}
