export default function createCandidateBuilder({ runInteractive, docker, repoRoot, buildLog }) {
  return async (args, options = {}) =>
    runInteractive(docker, ["run", "--rm", "--entrypoint", "/host-node", ...args], {
      cwd: repoRoot,
      logFile: buildLog,
      ...options,
    });
}
