import { readdir, readFile } from "node:fs/promises";
import { default as env } from "./lib/env.mjs";
import { default as run } from "./lib/run.mjs";
import readPublishedGeneration from "./repository/generation.mjs";
import synchronizeLiveRepository from "./commit-publish-repository/live-sync.mjs";
import syncGitBranch from "./commit-publish-repository/git-history.mjs";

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
  const status = await git(["status", "--porcelain=v1"]);
  const branch =
    configuredBranch || (await git(["symbolic-ref", "--quiet", "--short", "HEAD"])).stdout.trim();
  if (!branch) throw new Error("repository HEAD is detached; set REPOSITORY_GIT_BRANCH");
  if (!status.stdout.trim()) {
    await syncGitBranch({ git, remote, branch });
    await synchronizeLiveRepository({ liveRoot, root, remote, branch, execute, log });
    log("[repo-git] repository is clean. Remote history verified.");
    return;
  }
  await syncGitBranch({ git, remote, branch, dirty: true, push: false });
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
  await syncGitBranch({ git, remote, branch });
  await synchronizeLiveRepository({ liveRoot, root, remote, branch, execute, log });
  log(`[repo-git] committed and pushed generation ${generation}`);
}
