import listFiles from "../../candidate-readiness/files.mjs";
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import createClient from "./client.mjs";
import runJob from "./run-smoke-job.mjs";
import stageImage from "./stage-image.mjs";

export default async function runLifecycle(
  { image, script, repoDir, format, target, runId },
  {
    environment = process.env,
    stage = stageImage,
    submit = runJob,
    read = readFile,
    copy = cp,
    make = mkdir,
    remove = rm,
    client = createClient,
  } = {},
) {
  const requestId = environment.CONDUCTOR_SMOKE_REQUEST_ID;
  const attempt = Number(environment.CONDUCTOR_SMOKE_ATTEMPT);
  const smokeStage = environment.CONDUCTOR_SMOKE_STAGE;
  const laneId = environment.CONDUCTOR_SMOKE_LANE;
  const sourceCommit = environment.CONDUCTOR_SOURCE_REVISION;
  if (
    !requestId ||
    !Number.isSafeInteger(attempt) ||
    attempt < 1 ||
    !smokeStage ||
    !laneId ||
    !sourceCommit
  )
    throw new Error("complete smoke identity environment is required");
  if (!target || target !== environment.CONDUCTOR_SMOKE_DISTRIBUTION)
    throw new Error("Smoke-3 target distribution is missing or conflicting");
  const workspaceRoot =
    environment.CONDUCTOR_WORKSPACE_ROOT || "/var/lib/gluster-packaging/workspaces";
  const smokeResultRoot =
    environment.CONDUCTOR_SMOKE_RESULT_ROOT || "/var/lib/gluster-packaging/smoke-results";
  const candidateDir = path.join(
    workspaceRoot,
    "isolated-smoke",
    runId,
    laneId,
    requestId,
    String(attempt),
    target,
    smokeStage,
  );
  const token = await read(
    environment.CONDUCTOR_KUBERNETES_TOKEN_FILE ||
      "/var/run/secrets/kubernetes.io/serviceaccount/token",
    "utf8",
  );
  const request = client({
    apiRoot: environment.CONDUCTOR_KUBERNETES_API || "https://kubernetes.default.svc:443",
    token: token.trim(),
  });
  let expectedLabels = {};
  if (smokeStage === "smoke-3") {
    try {
      expectedLabels = JSON.parse(environment.CONDUCTOR_SMOKE_EXPECTED_LABELS || "");
    } catch (error) {
      throw new Error("Smoke-3 expected image labels are required", { cause: error });
    }
    if (!expectedLabels || typeof expectedLabels !== "object" || Array.isArray(expectedLabels))
      throw new Error("Smoke-3 expected image labels must be an object");
  }
  const pinned = await stage({ image, repoDir, requestId, environment, expectedLabels });
  try {
    await make(candidateDir, { recursive: true });
    if (repoDir) await copy(repoDir, candidateDir, { recursive: true });
    const candidateDigest = repoDir
      ? "sha256:" +
        createHash("sha256")
          .update(JSON.stringify(await listFiles(candidateDir)))
          .digest("hex")
      : pinned.split("@")[1];
    const result = await submit({
      request,
      environment,
      requestId,
      attempt,
      runId,
      workspaceRoot,
      smokeResultRoot,
      candidateDir,
      candidateDigest,
      lane: {
        id: laneId,
        format,
        distributionId: target,
        sourceCommit,
      },
      image: pinned,
      stage: smokeStage,
      command: ["bash", "-euc"],
      args: [
        `${script}\nprintf '{"run_id":"%s","lane":"%s","request_id":"%s","attempt":%s,"distribution":"%s","stage":"%s","source_commit":"%s","candidate_digest":"%s"}\\n' "$CONDUCTOR_RUN_ID" "$CONDUCTOR_SMOKE_LANE" "$CONDUCTOR_SMOKE_REQUEST_ID" "$CONDUCTOR_SMOKE_ATTEMPT" "$CONDUCTOR_SMOKE_DISTRIBUTION" "$CONDUCTOR_SMOKE_STAGE" "$CONDUCTOR_SOURCE_REVISION" "$CONDUCTOR_SMOKE_CANDIDATE_DIGEST" > "$SMOKE_RESULT"`,
      ],
      mkdir: make,
      readFile: read,
      captureLogs: true,
    });
    const smokeValidation = result.validation?.validation || result.validation;
    if (smokeStage === "smoke-3") {
      const digest = pinned.split("@")[1];
      if (!/^sha256:[a-f0-9]{64}$/.test(digest || ""))
        throw new Error("Smoke-3 staged image has no verified digest");
      if (!smokeValidation.checks) smokeValidation.checks = {};
      if (typeof smokeValidation.checks !== "object" || Array.isArray(smokeValidation.checks))
        throw new Error("Smoke-3 result checks must be an object");
      smokeValidation.checks.image_labels = {
        status: "passed",
        digest,
        fields: Object.keys(expectedLabels),
      };
    }
    return { code: 0, stdout: result.output, stderr: "", validation: smokeValidation };
  } finally {
    await remove(candidateDir, { recursive: true, force: true });
  }
}
