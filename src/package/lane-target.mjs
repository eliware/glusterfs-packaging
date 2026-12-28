import path from "node:path";
import { mkdir, readFile } from "node:fs/promises";
import { default as env } from "../lib/env.mjs";
import { default as run } from "../lib/run.mjs";
import { default as mergePackageSmoke2Records } from "./validation/merge/smoke2-records.mjs";
import { default as assertValidationRecord } from "../validation-schema/assert-record.mjs";

export default async function runPackageSmoke2Target({
  lane,
  packageDir,
  smokeWorkspace,
  target_os,
  priorRecords,
  localStatus,
  withLocalStageLock,
  log,
  repoRoot,
  runId,
  requestId,
  attempt,
  onResult,
}) {
  if (
    !/^\d+$/.test(requestId || "") &&
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requestId || "")
  )
    throw new Error("smoke request ID must be a decimal string or a legacy UUID");
  if (!Number.isSafeInteger(Number(attempt)) || Number(attempt) < 1)
    throw new Error("smoke attempt must be a positive integer");
  if (!lane.sourceCommit) throw new Error("smoke source commit is required");
  const status = localStatus(
    `${lane.id}-smoke-2-${target_os}`,
    `${lane.id} smoke-2 ${target_os}`,
    "smoke-2",
  );
  const resultFile = path.join(smokeWorkspace, `smoke-2-${target_os}.json`);
  await mkdir(smokeWorkspace, { recursive: true });
  await status.update({ state: "queued", percent: 0, eta: "pending", log: "0/0" });
  log(`${lane.id}: smoke-2 starting locally`, target_os);
  try {
    await withLocalStageLock("smoke-2", async () => {
      await status.update({ state: "in_progress", percent: 50, eta: "running", log: "0/0" });
      await run("node", [path.join(repoRoot, "bin/run-local-package-smoke.mjs")], {
        capture: true,
        env: {
          ...process.env,
          PACKAGE_FORMAT: lane.format,
          REPO_DIR: packageDir,
          SMOKE_OS: target_os,
          SMOKE_RESULT: resultFile,
          CONTAINER_RUNTIME: env("CONTAINER_RUNTIME", "docker"),
          CONDUCTOR_RUN_ID: runId,
          CONDUCTOR_SMOKE_REQUEST_ID: requestId,
          CONDUCTOR_SMOKE_ATTEMPT: String(attempt),
          CONDUCTOR_SMOKE_STAGE: "smoke-2",
          CONDUCTOR_SMOKE_LANE: lane.id,
          CONDUCTOR_SMOKE_DISTRIBUTION: target_os,
          CONDUCTOR_SOURCE_REVISION: lane.sourceCommit,
          UNSIGNED_CANDIDATE: "0",
        },
      });
    });
    await status.update({ state: "success", percent: 100, eta: "complete", log: "1/1" });
  } catch (error) {
    await status.update({
      state: "failure",
      percent: 100,
      eta: "failed",
      log: "0/1",
      error: error.message,
    });
    throw error;
  }
  const validation = JSON.parse(await readFile(resultFile, "utf8"));
  assertValidationRecord(validation, {
    coreField: "package_core",
    label: `${lane.id}/${target_os} smoke-2`,
  });
  const record = {
    target_os,
    request_id: requestId,
    attempt: Number(attempt),
    stage: "smoke-2",
    source_commit: lane.sourceCommit,
    validation,
    workflow: process.env.KUBERNETES_SERVICE_HOST ? "kubernetes" : "local-docker",
    run_id: runId,
  };
  await onResult(record, mergePackageSmoke2Records(lane, priorRecords, [record]));
  return record;
}
