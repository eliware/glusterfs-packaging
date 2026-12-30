import path from "node:path";
import validateImageSmoke from "./validation.mjs";
import validateImageLabels from "../../../../image/labels/validate.mjs";

export default async function runImageSmoke({
  lane,
  distribution,
  environment,
  repoRoot,
  imageResultFile,
  runId,
  requestId,
  attempt,
  source,
  digest,
  expectedLabels,
  actualLabels,
  signal,
  run,
  rm,
  readFile,
  writeFile,
}) {
  const validationFile = `${imageResultFile}.validation-${requestId}-${attempt}.json`;
  await rm(validationFile, { force: true });
  const script = path.join(
    repoRoot,
    lane.format === "deb" ? "bin/container-smoke-deb.mjs" : "bin/container-smoke.mjs",
  );
  const childEnvironment = { ...environment };
  Object.assign(childEnvironment, {
    CONDUCTOR_RUN_ID: runId,
    CONDUCTOR_SMOKE_REQUEST_ID: requestId,
    CONDUCTOR_SMOKE_ATTEMPT: String(attempt),
    CONDUCTOR_SMOKE_DISTRIBUTION: distribution,
    IMAGE_DISTRIBUTION: distribution,
    IMAGE: source,
    IMAGE_TAG: source,
    CONTAINER_VALIDATION_FILE: validationFile,
    PUBLISH_IMAGE: "0",
  });
  await run("node", [script], {
    capture: true,
    env: childEnvironment,
    signal,
  });
  validateImageLabels(actualLabels, expectedLabels);
  const labelProof = {
    status: "passed",
    digest,
    fields: Object.keys(expectedLabels),
    values: Object.fromEntries(Object.keys(expectedLabels).map((key) => [key, actualLabels[key]])),
  };
  const validationRecord = JSON.parse(await readFile(validationFile, "utf8"));
  validationRecord.checks = { ...validationRecord.checks, image_labels: labelProof };
  validationRecord.smoke_job_result = {
    ...validationRecord.smoke_job_result,
    checks: {
      ...validationRecord.smoke_job_result?.checks,
      image_labels: labelProof,
    },
  };
  const validation = validateImageSmoke({
    validation: validationRecord,
    runId,
    lane,
    distribution,
    identity: {
      run_id: runId,
      lane: lane.id,
      request_id: requestId,
      attempt,
      distribution,
      stage: "smoke-3",
      source_commit: lane.sourceCommit,
      candidate_digest: digest,
    },
    expectedLabels,
  });
  await writeFile(validationFile, `${JSON.stringify(validation, null, 2)}\n`);
  return validation;
}
