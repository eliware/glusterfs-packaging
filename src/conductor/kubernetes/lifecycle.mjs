import { cp, mkdir, readFile, rm } from "node:fs/promises";
import createClient from "./client.mjs";
import createLifecycleClient from "./lifecycle/client.mjs";
import createSmokeIdentity from "./lifecycle/identity.mjs";
import createLifecycleImageStage from "./lifecycle/image-stage.mjs";
import createSmokeCandidatePath from "./lifecycle/paths.mjs";
import runJob from "./run-smoke-job.mjs";
import stageImage from "./stage-image.mjs";

const { getCandidateDigest, getExpectedImageLabels, recordImageLabelProof, stageCandidateImage } =
  createLifecycleImageStage();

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
  const identity = createSmokeIdentity({ environment, target });
  const { requestId, attempt, stage: smokeStage, laneId, sourceCommit } = identity;
  const workspaceRoot =
    environment.CONDUCTOR_WORKSPACE_ROOT || "/var/lib/gluster-packaging/workspaces";
  const smokeResultRoot =
    environment.CONDUCTOR_SMOKE_RESULT_ROOT || "/var/lib/gluster-packaging/smoke-results";
  const candidateDir = createSmokeCandidatePath({ workspaceRoot, runId, identity });
  try {
    const request = await createLifecycleClient({ environment, read, client });
    const expectedLabels = getExpectedImageLabels(smokeStage, environment);
    const staged = await stageCandidateImage({
      stage,
      image,
      repoDir,
      requestId,
      environment,
      expectedLabels,
    });
    const pinned = typeof staged === "string" ? staged : staged.reference;
    const actualLabels = typeof staged === "string" ? undefined : staged.labels;
    await make(candidateDir, { recursive: true });
    if (repoDir) await copy(repoDir, candidateDir, { recursive: true });
    const candidateDigest = await getCandidateDigest({
      repoDir,
      candidateDir,
      pinned,
      stage: smokeStage,
    });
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
    const checks = Object.values(smokeValidation?.checks || {});
    if (checks.some((check) => check?.status === "failed"))
      throw new Error("smoke Job returned failed validation checks");
    if (smokeStage === "smoke-3")
      recordImageLabelProof({ smokeValidation, pinned, expectedLabels, actualLabels });
    return { code: 0, stdout: result.output, stderr: "", validation: smokeValidation };
  } finally {
    await remove(candidateDir, { recursive: true, force: true });
  }
}
