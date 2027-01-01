export default function smokeEnvironment(
  { lane, runId, requestId, attempt, candidateDigest, candidateDir },
  file,
  environment = process.env,
) {
  return {
    PATH: environment.PATH,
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
  };
}
