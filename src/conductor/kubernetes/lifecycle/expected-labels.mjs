export default function getExpectedImageLabels(smokeStage, environment) {
  if (smokeStage !== "smoke-3") return {};
  let expectedLabels;
  try {
    expectedLabels = JSON.parse(environment.CONDUCTOR_SMOKE_EXPECTED_LABELS || "");
  } catch (error) {
    throw new Error("Smoke-3 expected image labels are required", { cause: error });
  }
  if (!expectedLabels || typeof expectedLabels !== "object" || Array.isArray(expectedLabels))
    throw new Error("Smoke-3 expected image labels must be an object");
  return expectedLabels;
}
