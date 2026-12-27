import path from "node:path";
import localCandidatePackageDir from "../local-candidate.mjs";

export default function resolveCandidatePaths({ settings, repoRoot, readEnv, cacheFamily }) {
  const packageDir = localCandidatePackageDir({
    format: settings.format,
    candidateDir: settings.candidateDir,
    distribution: settings.targetOs,
    suite: settings.suite,
    version: settings.version,
  });
  const containerPackageDir = `/candidate/${path
    .relative(settings.candidateDir, packageDir)
    .split(path.sep)
    .join("/")}`;
  const runtimeRoot = readEnv("BUILD_STATE_ROOT", "/var/lib/eliware/glusterfs-packaging");
  const logDirectory = path.join(
    readEnv("CONDUCTOR_LOG_ROOT", path.join(settings.workspaceDir, "logs")),
    settings.runId,
  );
  const buildLog = path.join(logDirectory, `${readEnv("CANDIDATE_ID", "candidate")}.log`);
  const builderImage =
    settings.format === "rpm"
      ? "eliware/glusterfs-el10-package-builder:local"
      : `eliware/glusterfs-${settings.targetOs}-${settings.suite}-package-builder:local`;
  const builderDockerfile =
    settings.format === "rpm"
      ? path.join(repoRoot, "containers/centos10-builder.Dockerfile")
      : path.join(
          repoRoot,
          settings.targetOs === "ubuntu"
            ? "containers/ubuntu-noble-builder.Dockerfile"
            : "containers/debian-bookworm-builder.Dockerfile",
        );
  const cacheDir = path.join(
    readEnv("CCACHE_ROOT", path.join(runtimeRoot, "ccaches")),
    cacheFamily,
  );
  const checkoutDir = path.join(
    readEnv("CHECKOUT_ROOT", path.join(runtimeRoot, "checkouts")),
    settings.channel,
  );
  return {
    packageDir,
    containerPackageDir,
    logDirectory,
    buildLog,
    builderImage,
    builderDockerfile,
    cacheDir,
    checkoutDir,
  };
}
