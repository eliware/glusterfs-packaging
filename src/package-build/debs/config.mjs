import resolveDebPaths from "./paths.mjs";

export default async function resolveDebBuildConfig({ root, config, readEnv, execute }) {
  const { target, suite, workspace, sourceDir, outputDir } = resolveDebPaths({
    root,
    config,
    readEnv,
  });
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
