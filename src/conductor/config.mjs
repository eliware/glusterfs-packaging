import path from "node:path";
import { default as env } from "../lib/env.mjs";
export default function createConductorConfig({ cliArgs, cliNoRebuild, cliSkipPublication }) {
  if (cliArgs.get("candidate-path") || cliArgs.get("candidate"))
    process.env.CONDUCTOR_WORKSPACE_ROOT =
      cliArgs.get("candidate-path") || cliArgs.get("candidate");
  if (cliArgs.get("repo-path") || cliArgs.get("repo"))
    process.env.PUBLISH_ROOT = cliArgs.get("repo-path") || cliArgs.get("repo");
  const stateRoot = env("CONDUCTOR_STATE_ROOT", "/var/lib/gluster-packaging/conductor");
  const workspaceRoot = env("CONDUCTOR_WORKSPACE_ROOT", "/var/lib/gluster-packaging/workspaces");
  const logRoot = env("CONDUCTOR_LOG_ROOT", "/var/log/gluster-packaging");
  const scratchRoot = env("CONDUCTOR_SCRATCH_ROOT", "/var/tmp/gluster-packaging");
  const smokeResultRoot = env(
    "CONDUCTOR_SMOKE_RESULT_ROOT",
    "/var/lib/gluster-packaging/smoke-results",
  );
  const liveRoot = env("GLUSTER_LIVE_REPOSITORY_ROOT", "");
  return {
    repositoryCommitScript: env("CONDUCTOR_REPOSITORY_COMMIT_SCRIPT", ""),
    lockDir: path.join(stateRoot, "lock"),
    noRebuild: cliNoRebuild || env("CONDUCTOR_NO_REBUILD", "0") === "1",
    skipPublication: cliSkipPublication || env("CONDUCTOR_NO_PUBLISH", "0") === "1",
    stateFile: env("CONDUCTOR_STATE_FILE", path.join(stateRoot, "rpm-conductor-state.json")),
    stateRoot,
    workspaceRoot,
    logRoot,
    scratchRoot,
    smokeResultRoot,
    publicationRoot: env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository"),
    liveRoot,
  };
}
