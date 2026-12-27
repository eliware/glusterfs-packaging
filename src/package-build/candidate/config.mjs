import env from "../../lib/env.mjs";
import { repoRoot } from "../../lib/values.mjs";
import validateCandidateConfig from "./validate-config.mjs";
import resolveCandidatePaths from "./paths.mjs";
import createCandidateMounts from "./mounts.mjs";

export default function createCandidateConfig() {
  const settings = {
    format: env("PACKAGE_FORMAT"),
    candidateDir: env("CANDIDATE_DIR"),
    workspaceDir: env("WORKSPACE_DIR"),
    targetOs: env("TARGET_OS"),
    suite: env("DEB_SUITE", ""),
    version: env("GLUSTER_VERSION"),
    packageVersion: env("PACKAGE_VERSION"),
    channel: env("CHANNEL"),
    sourceRef: env("SOURCE_REF"),
    sourceCommit: env("SOURCE_COMMIT"),
    runId: env("CONDUCTOR_RUN_ID"),
    docker: env("CONTAINER_RUNTIME", "docker"),
  };
  const cacheFamily = validateCandidateConfig(settings);
  const paths = resolveCandidatePaths({ settings, repoRoot, readEnv: env, cacheFamily });
  const mounts = createCandidateMounts({ settings, paths, repoRoot, readEnv: env });
  return { ...settings, ...paths, ...mounts };
}
