const protectedNames = new Set([
  "PACKAGE_FORMAT",
  "PACKAGE_DIR",
  "SMOKE_RESULT",
  "SMOKE_BRICK_ROOT",
  "SMOKE_DISTRIBUTION",
  "CONDUCTOR_RUN_ID",
]);

export default function validateSmokeEnvironment(extraEnv) {
  if (extraEnv.some(({ name }) => protectedNames.has(name)))
    throw new Error("extraEnv cannot override protected smoke variables");
}
