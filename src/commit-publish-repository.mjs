import { readdir, readFile } from "node:fs/promises";
import { default as env } from "./lib/env.mjs";
import { default as run } from "./lib/run.mjs";
import readPublishedGeneration from "./repository/generation.mjs";

export default async function commitPublishRepository(dependencies = {}) {
  const {
    readEnv = env,
    list = readdir,
    read = readFile,
    execute = run,
    log = console.log,
    root = readEnv("GLUSTER_REPOSITORY_ROOT", "/var/eliware/glusterfs-repository"),
    liveRoot = readEnv("GLUSTER_LIVE_REPOSITORY_ROOT", ""),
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
  const syncLive = async () => {
    if (!liveRoot) return;
    const expected = (await git(["rev-parse", "HEAD"])).stdout.trim();
    const liveGit = (args) => execute("git", args, { cwd: liveRoot, capture: true });
    const status = await liveGit(["status", "--porcelain=v1"]);
    if (status.stdout.trim()) throw new Error("live repository has local changes");
    await liveGit(["pull", "--ff-only", remote, branch]);
    const actual = (await liveGit(["rev-parse", "HEAD"])).stdout.trim();
    if (!expected || actual !== expected)
      throw new Error(`live repository commit ${actual} does not match staging commit ${expected}`);
    log(`[repo-git] live repository synchronized to ${actual}`);
  };
  const status = await git(["status", "--porcelain=v1"]);
  const branch =
    configuredBranch || (await git(["symbolic-ref", "--quiet", "--short", "HEAD"])).stdout.trim();
  if (!branch) throw new Error("repository HEAD is detached; set REPOSITORY_GIT_BRANCH");
  if (!status.stdout.trim()) {
    await git(["push", remote, `${branch}:${branch}`], { capture: false });
    await syncLive();
    log("[repo-git] repository is clean. Push completed.");
    return;
  }
  const generation = await readPublishedGeneration({ root, list, read });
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
  await syncLive();
  log(`[repo-git] committed and pushed generation ${generation}`);
}
