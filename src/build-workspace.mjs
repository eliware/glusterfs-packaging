import path from "node:path";
import { mkdir } from "node:fs/promises";
import { default as env } from "./lib/env.mjs";
import { default as exists } from "./lib/exists.mjs";
import { default as parseEnvFile } from "./lib/parse-env-file.mjs";
import { repoRoot } from "./lib/values.mjs";
import { default as remove } from "./lib/remove.mjs";
import { default as runInteractive } from "./lib/run-interactive.mjs";

export default async function buildWorkspace(dependencies = {}) {
  const {
    readEnv = env,
    has = exists,
    parse = parseEnvFile,
    createDirectory = mkdir,
    removePath = remove,
    executeInteractive = runInteractive,
    root = repoRoot,
    environment = process.env,
    log = console.log,
  } = dependencies;
  const configFile = readEnv("BUILD_CONFIG", path.join(root, "config/el10-x86_64.env"));
  if (!(await has(configFile))) throw new Error(`build config does not exist: ${configFile}`);
  const config = { ...(await parse(configFile)), ...environment };
  const workspace = readEnv("WORKSPACE_ROOT", "/workspaces/stable");
  const version = config.GLUSTER_VERSION;
  const output = readEnv("OUTPUT_DIR", path.join(root, `artifacts/el10/x86_64/${version}`));
  const stable = readEnv("STABLE_DIR", path.join(root, "artifacts/el10/x86_64/stable"));
  const sourceWorktree = readEnv("SOURCE_DIR", path.join(workspace, "source-worktree"));
  if (!(await has(root))) throw new Error(`packaging checkout does not exist: ${root}`);
  if (readEnv("CLEAN_BUILD", "0") === "1") {
    await removePath(sourceWorktree);
    await removePath(path.join(workspace, "selinux-source"));
    await removePath(output);
    await removePath(stable);
  }
  const ccacheDir = readEnv("CCACHE_DIR", path.join(path.dirname(workspace), "ccache"));
  await createDirectory(ccacheDir, { recursive: true });
  const common = {
    ...environment,
    REPO_ROOT: root,
    BUILD_CONFIG: configFile,
    SOURCE_DIR: sourceWorktree,
    SOURCE_MAIN_DIR: readEnv("SOURCE_MAIN_DIR", path.join(path.dirname(workspace), "source-main")),
    SELINUX_SOURCE_DIR: path.join(workspace, "selinux-source"),
    CCACHE_DIR: ccacheDir,
    OUTPUT_DIR: output,
    SOURCE_REF: readEnv("SOURCE_REF", config.GLUSTER_TAG),
    APPLY_PATCHES: readEnv("APPLY_PATCHES", "1"),
  };
  if (readEnv("FAST_CHECK_ONLY", "0") === "1")
    await executeInteractive("node", [path.join(root, "bin/build-rpms.mjs")], {
      env: { ...common, BUILD_ONLY: "1" },
    });
  else {
    await executeInteractive("node", [path.join(root, "bin/build-rpms.mjs")], { env: common });
    await executeInteractive("node", [path.join(root, "bin/make-repository.mjs"), output, stable], {
      env: common,
    });
  }
  log(`Incremental workspace build completed: ${workspace}`);
}
