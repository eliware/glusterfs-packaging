import path from "node:path";
export default function createPackageSmokeRunner({ services, runtime }) {
  return async ({ lane, runId, requestId, attempt, candidateDigest, candidateDir }) => {
    const file = path.join(candidateDir, "validation.json");
    await runtime.verifyAuthority();
    try {
      await services.run(process.execPath, [path.join(services.repoRoot, "bin/smoke-test.mjs")], {
        signal: runtime.signal,
        timeout: 120000,
        env: {
          PATH: process.env.PATH,
          PACKAGE_FORMAT: lane.format,
          PACKAGE_DIR: candidateDir,
          SMOKE_RESULT: file,
          CONDUCTOR_RUN_ID: runId,
          CONDUCTOR_SMOKE_LANE: lane.id,
          CONDUCTOR_SMOKE_REQUEST_ID: requestId,
          CONDUCTOR_SMOKE_ATTEMPT: String(attempt),
          CONDUCTOR_SMOKE_STAGE: "smoke-test",
          CONDUCTOR_SMOKE_DISTRIBUTION: lane.distribution,
          CONDUCTOR_SOURCE_REVISION: lane.sourceCommit,
          CONDUCTOR_SMOKE_CANDIDATE_DIGEST: candidateDigest,
        },
      });
      await runtime.verifyAuthority();
      return JSON.parse(await services.readFile(file, "utf8"));
    } catch (error) {
      if (!runtime.signal?.aborted) error.terminalSmokeFailure = true;
      throw error;
    }
  };
}
