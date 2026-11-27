import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { env, run } from "./lib.mjs";

export default async function commitPublishRepository(dependencies = {}) {
  const {
    readEnv = env,
    list = readdir,
    read = readFile,
    execute = run,
    log = console.log,
    root = readEnv("GLUSTER_REPOSITORY_ROOT", "/mnt/pvc/gluster-repository-http"),
  } = dependencies;
  const remote = readEnv("REPOSITORY_GIT_REMOTE", "origin");
  const configuredBranch = readEnv("REPOSITORY_GIT_BRANCH", "");
  const userName = readEnv("REPOSITORY_GIT_USER_NAME", "Eliware");
  const userEmail = readEnv(
    "REPOSITORY_GIT_USER_EMAIL",
    "github-actions[bot]@users.noreply.github.com",
  );
  const git = (args, options = {}) =>
    execute("git", args, { cwd: root, capture: true, ...options });
  const status = await git(["status", "--porcelain=v1"]);
  if (!status.stdout.trim()) {
    log("[repo-git] repository is clean. No commit is needed.");
    return;
  }
  const branch =
    configuredBranch || (await git(["symbolic-ref", "--quiet", "--short", "HEAD"])).stdout.trim();
  if (!branch) throw new Error("repository HEAD is detached; set REPOSITORY_GIT_BRANCH");
  let generation = "unknown";
  try {
    const generations = await list(path.join(root, ".generations"));
    generation =
      generations
        .filter((name) => /^\d{8}T[^-]+-.+$/.test(name))
        .sort()
        .at(-1) || generation;
  } catch {
    // Keep the default when generation data is unavailable.
  }
  try {
    const active = JSON.parse(
      await read(path.join(root, "metadata", "active-generation.json"), "utf8"),
    );
    if (generation === "unknown") generation = active.generation || generation;
  } catch {
    // The Git snapshot remains useful when generation metadata is missing.
  }
  await git(["add", "--all"]);
  await git(
    [
      "-c",
      `user.name=${userName}`,
      "-c",
      `user.email=${userEmail}`,
      "commit",
      "-m",
      `Publish repository generation ${generation}`,
    ],
    { capture: false },
  );
  await git(["push", remote, `${branch}:${branch}`], { capture: false });
  log(`[repo-git] committed and pushed generation ${generation}`);
}
