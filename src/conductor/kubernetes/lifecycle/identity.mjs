export default function createSmokeIdentity({ environment, target }) {
  const requestId = environment.CONDUCTOR_SMOKE_REQUEST_ID;
  const attempt = Number(environment.CONDUCTOR_SMOKE_ATTEMPT);
  const stage = environment.CONDUCTOR_SMOKE_STAGE;
  const laneId = environment.CONDUCTOR_SMOKE_LANE;
  const sourceCommit = environment.CONDUCTOR_SOURCE_REVISION;
  if (
    !/^\d+$/.test(requestId || "") ||
    !Number.isSafeInteger(attempt) ||
    attempt < 1 ||
    stage !== "smoke-2" ||
    !laneId ||
    !sourceCommit
  )
    throw new Error("complete smoke identity environment with a decimal request ID is required");
  if (!target || target !== environment.CONDUCTOR_SMOKE_DISTRIBUTION)
    throw new Error("RPM target distribution is missing or conflicting");
  return { requestId, attempt, stage, laneId, sourceCommit, target };
}
