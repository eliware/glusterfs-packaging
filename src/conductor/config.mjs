import path from "node:path";
import { default as env } from "../lib/env.mjs";
export default function createConductorConfig({ cliArgs, cliNoRebuild, cliSkipPublication }) {
  if (cliArgs.get("candidate-path") || cliArgs.get("candidate"))
    process.env.CONDUCTOR_WORKSPACE_ROOT =
      cliArgs.get("candidate-path") || cliArgs.get("candidate");
  if (cliArgs.get("repo-path") || cliArgs.get("repo"))
    process.env.PUBLISH_ROOT = cliArgs.get("repo-path") || cliArgs.get("repo");
  const stateRoot = env("CONDUCTOR_STATE_ROOT", "/var/lib/gluster-packaging/conductor");
  const publicationRoot = env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository");
  const workspaceRoot = env("CONDUCTOR_WORKSPACE_ROOT", "/var/lib/gluster-packaging/workspaces");
  return {
    repositoryCommitScript: env("CONDUCTOR_REPOSITORY_COMMIT_SCRIPT", ""),
    lockDir: path.join(stateRoot, "lock"),
    noRebuild: cliNoRebuild || env("CONDUCTOR_NO_REBUILD", "0") === "1",
    skipPublication: cliSkipPublication || env("CONDUCTOR_NO_PUBLISH", "0") === "1",
    // Checkpoints are published beside the artifacts so the Git publication
    // commit captures the exact state used to produce them. Keep the lock and
    // transient status files local to prevent exposure of runtime coordination.
    stateFile: env(
      "CONDUCTOR_STATE_FILE",
      path.join(publicationRoot, "metadata", "conductor-state.json"),
    ),
    stateRoot,
    workspaceRoot,
  };
}
