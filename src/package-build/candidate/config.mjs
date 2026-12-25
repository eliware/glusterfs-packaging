import path from "node:path";
import env from "../../lib/env.mjs";
import { repoRoot } from "../../lib/values.mjs";
import localCandidatePackageDir from "../local-candidate.mjs";
export default function createCandidateConfig() {
  const format = env("PACKAGE_FORMAT");
  const candidateDir = env("CANDIDATE_DIR");
  const workspaceDir = env("WORKSPACE_DIR");
  const targetOs = env("TARGET_OS");
  const suite = env("DEB_SUITE", "");
  const version = env("GLUSTER_VERSION");
  const packageVersion = env("PACKAGE_VERSION");
  const channel = env("CHANNEL");
  const sourceRef = env("SOURCE_REF");
  const sourceCommit = env("SOURCE_COMMIT");
  const runId = env("CONDUCTOR_RUN_ID");
  const docker = env("CONTAINER_RUNTIME", "docker");
  if (!format || !["rpm", "deb"].includes(format))
    throw new Error("PACKAGE_FORMAT must be rpm or deb");
  for (const [key, value] of Object.entries({
    CANDIDATE_DIR: candidateDir,
    WORKSPACE_DIR: workspaceDir,
    TARGET_OS: targetOs,
    GLUSTER_VERSION: version,
    PACKAGE_VERSION: packageVersion,
    CHANNEL: channel,
    SOURCE_REF: sourceRef,
    SOURCE_COMMIT: sourceCommit,
    CONDUCTOR_RUN_ID: runId,
  }))
    if (!value) throw new Error(`${key} is required`);
  if (format === "deb" && !suite) throw new Error("DEB_SUITE is required for Debian builds");

  const packageDir = localCandidatePackageDir({
    format,
    candidateDir,
    distribution: targetOs,
    suite,
    version,
  });
  const containerPackageDir = `/candidate/${path.relative(candidateDir, packageDir).split(path.sep).join("/")}`;
  const logDirectory = path.join(env("CONDUCTOR_LOG_ROOT", path.join(workspaceDir, "logs")), runId);
  const buildLog = path.join(logDirectory, `${env("CANDIDATE_ID", "candidate")}.log`);
  const builderImage =
    format === "rpm"
      ? "eliware/glusterfs-el10-package-builder:local"
      : `eliware/glusterfs-${targetOs}-${suite}-package-builder:local`;
  const builderDockerfile =
    format === "rpm"
      ? path.join(repoRoot, "containers/centos10-builder.Dockerfile")
      : path.join(
          repoRoot,
          targetOs === "ubuntu"
            ? "containers/ubuntu-noble-builder.Dockerfile"
            : "containers/debian-bookworm-builder.Dockerfile",
        );
  const commonMounts = [
    "--mount",
    `type=bind,src=${process.execPath},dst=/host-node,readonly`,
    "--mount",
    `type=bind,src=${repoRoot},dst=/packaging,readonly`,
    "--mount",
    `type=bind,src=${workspaceDir},dst=/workspace`,
    "--mount",
    `type=bind,src=${candidateDir},dst=/candidate`,
  ];
  const cacheFamily = format === "rpm" ? "rhel" : targetOs;
  if (!["rhel", "debian", "ubuntu"].includes(cacheFamily))
    throw new Error(`unsupported cache family: ${cacheFamily}`);
  if (!["stable", "rolling"].includes(channel)) throw new Error(`unsupported channel: ${channel}`);
  const runtimeRoot = env("BUILD_STATE_ROOT", "/var/lib/eliware/glusterfs-packaging");
  const cacheDir = path.join(env("CCACHE_ROOT", path.join(runtimeRoot, "ccaches")), cacheFamily);
  const checkoutDir = path.join(env("CHECKOUT_ROOT", path.join(runtimeRoot, "checkouts")), channel);
  const buildMounts = [
    "--tmpfs",
    `/workspace:rw,exec,size=${env("BUILD_TMPFS_SIZE", "10g")}`,
    "--tmpfs",
    "/tmp:rw,exec,size=1g",
    "--tmpfs",
    "/var/tmp:rw,exec,size=1g",
    "--mount",
    `type=bind,src=${process.execPath},dst=/host-node,readonly`,
    "--mount",
    `type=bind,src=${repoRoot},dst=/packaging,readonly`,
    "--mount",
    `type=bind,src=${workspaceDir},dst=/seed,readonly`,
    "--mount",
    `type=bind,src=${cacheDir},dst=/cache-disk`,
    "--mount",
    `type=bind,src=${checkoutDir},dst=/checkout`,
    "--mount",
    `type=bind,src=${candidateDir},dst=/candidate`,
  ];
  return {
    format,
    candidateDir,
    workspaceDir,
    targetOs,
    suite,
    version,
    packageVersion,
    channel,
    sourceRef,
    sourceCommit,
    runId,
    docker,
    packageDir,
    containerPackageDir,
    logDirectory,
    buildLog,
    builderImage,
    builderDockerfile,
    commonMounts,
    cacheDir,
    checkoutDir,
    buildMounts,
  };
}
