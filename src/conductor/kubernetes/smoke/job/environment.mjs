const protectedNames = new Set([
  "PACKAGE_FORMAT",
  "PACKAGE_DIR",
  "SMOKE_RESULT",
  "SMOKE_BRICK_ROOT",
  "SMOKE_DISTRIBUTION",
  "CONDUCTOR_RUN_ID",
  "CONDUCTOR_SMOKE_LANE",
  "CONDUCTOR_SMOKE_REQUEST_ID",
  "CONDUCTOR_SMOKE_ATTEMPT",
  "CONDUCTOR_SMOKE_DISTRIBUTION",
  "CONDUCTOR_SMOKE_STAGE",
  "CONDUCTOR_SOURCE_REVISION",
  "CONDUCTOR_SMOKE_CANDIDATE_DIGEST",
]);

export default function validateSmokeEnvironment(extraEnv) {
  if (extraEnv.some(({ name }) => protectedNames.has(name)))
    throw new Error("extraEnv cannot override protected smoke variables");
}
