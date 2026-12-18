import path from "node:path";
import { default as exists } from "./lib/exists.mjs";
import { default as env } from "./lib/env.mjs";
import { repoRoot } from "./lib/values.mjs";
import { default as run } from "./lib/run.mjs";

export default async function runLocalPackageSmoke(dependencies = {}) {
  const {
    readEnv = env,
    has = exists,
    execute = run,
    root = repoRoot,
    environment = process.env,
    log = console.log,
  } = dependencies;
  const format = readEnv("PACKAGE_FORMAT");
  const repoDir = readEnv("REPO_DIR");
  const target = readEnv("SMOKE_OS");
  const resultFile = readEnv("SMOKE_RESULT");
  if (!repoDir || !target || !resultFile)
    throw new Error("PACKAGE_FORMAT, REPO_DIR, SMOKE_OS, and SMOKE_RESULT are required");
  if (!(await has(repoDir))) throw new Error(`package directory does not exist: ${repoDir}`);
  const script =
    format === "rpm"
      ? path.join(root, "bin/smoke-install.mjs")
      : format === "deb"
        ? path.join(root, "bin/smoke-install-deb.mjs")
        : null;
  if (!script) throw new Error(`unsupported package format: ${format}`);
  log(`[local-smoke-2] ${format} ${target} starting`);
  await execute("node", [script], {
    stream: true,
    env: {
      ...environment,
      PACKAGE_FORMAT: format,
      REPO_DIR: repoDir,
      SMOKE_OS: target,
      SMOKE_RESULT: resultFile,
      CONTAINER_RUNTIME: readEnv("CONTAINER_RUNTIME", "docker"),
      CONDUCTOR_RUN_ID: readEnv("CONDUCTOR_RUN_ID"),
    },
  });
  log(`[local-smoke-2] ${format} ${target} passed`);
}
