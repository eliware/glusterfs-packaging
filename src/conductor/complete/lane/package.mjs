import path from "node:path";
import createPackageRecord from "./package-record.mjs";
import verifySmoke from "../../../package/validation/smoke.mjs";
import waitForCandidate from "../../../candidate-readiness/wait.mjs";
import signPackageCandidate from "../../../sign/package-candidate.mjs";
import env from "../../../lib/env.mjs";

export default async function completeLanePackage({
  lane,
  checkpoint,
  packageCheckpoint,
  result,
  smoke,
  candidate,
  validationFile,
  saveStageCheckpoint,
  baseImageReference,
  baseDigest,
  dryRun,
  skipPublication,
  writeProvenance,
  packageRepositoryUrl,
  readEnv = env,
  wait = waitForCandidate,
  sign = signPackageCandidate,
}) {
  if (dryRun || packageCheckpoint) return { checkpoint, smoke, validationFile };
  verifySmoke(lane, result, smoke);
  if (checkpoint.package_candidate?.status !== "publication-ready") {
    const timeoutMs = Number(readEnv("CONDUCTOR_CANDIDATE_READY_TIMEOUT_MS", "120000"));
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0)
      throw new Error("CONDUCTOR_CANDIDATE_READY_TIMEOUT_MS must be a positive integer");
    await wait({
      candidateDir: candidate,
      packageDir: candidate,
      timeoutMs,
    });
    await sign({ candidateRoot: candidate, packageDir: candidate, format: lane.format });
    if (!skipPublication) {
      await writeProvenance(lane, candidate, result, validationFile);
      checkpoint = {
        ...checkpoint,
        package_candidate: {
          status: "publication-ready",
          source_commit: lane.sourceCommit,
          base_image: baseImageReference(lane),
          base_image_digest: baseDigest(lane),
          candidate_run_id: path.basename(path.dirname(candidate)),
          validation: smoke,
          build: result,
        },
      };
      await saveStageCheckpoint(lane, checkpoint);
    }
  }
  const packageRecord = await createPackageRecord({
    packageCheckpoint,
    skipPublication,
    lane,
    baseImageReference,
    baseDigest,
    packageRepositoryUrl,
    smoke,
    result,
  });
  return { checkpoint, smoke, validationFile, packageRecord };
}
