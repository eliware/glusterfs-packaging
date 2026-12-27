export default function createCandidateMounts({
  settings,
  paths,
  repoRoot,
  hostNode = process.execPath,
  readEnv,
}) {
  const commonMounts = [
    "--mount",
    `type=bind,src=${hostNode},dst=/host-node,readonly`,
    "--mount",
    `type=bind,src=${repoRoot},dst=/packaging,readonly`,
    "--mount",
    `type=bind,src=${settings.workspaceDir},dst=/workspace`,
    "--mount",
    `type=bind,src=${settings.candidateDir},dst=/candidate`,
  ];
  const buildMounts = [
    "--tmpfs",
    `/workspace:rw,exec,size=${readEnv("BUILD_TMPFS_SIZE", "10g")}`,
    "--tmpfs",
    "/tmp:rw,exec,size=1g",
    "--tmpfs",
    "/var/tmp:rw,exec,size=1g",
    "--mount",
    `type=bind,src=${hostNode},dst=/host-node,readonly`,
    "--mount",
    `type=bind,src=${repoRoot},dst=/packaging,readonly`,
    "--mount",
    `type=bind,src=${settings.workspaceDir},dst=/seed,readonly`,
    "--mount",
    `type=bind,src=${paths.cacheDir},dst=/cache-disk`,
    "--mount",
    `type=bind,src=${paths.checkoutDir},dst=/checkout`,
    "--mount",
    `type=bind,src=${settings.candidateDir},dst=/candidate`,
  ];
  return { commonMounts, buildMounts };
}
