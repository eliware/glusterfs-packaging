import path from "node:path";
import createPackageRecord from "./package-record.mjs";

export default async function completeLanePackage({
  lane,
  checkpoint,
  packageCheckpoint,
  result,
  smoke,
  candidate,
  validationFile,
  smoke2,
  workspaceRoot,
  runId,
  runPackageSmoke2,
  packageSmoke2Complete,
  saveStageCheckpoint,
  baseImageReference,
  baseDigest,
  mergePackageValidation,
  dryRun,
  skipPublication,
  localStatus,
  withLocalStageLock,
  log,
  repoRoot,
  logPlannedImages,
  imageInputsMatch,
  mkdir,
  writeFile,
  writeProvenance,
  packageRepositoryUrl,
}) {
  const smokeWorkspace = candidate || path.join(workspaceRoot, runId, lane.id, "smoke-2");
  if (!smoke2.length || !packageSmoke2Complete({ smoke2 }, lane)) {
    smoke2 = await runPackageSmoke2({
      lane,
      packageRoot: candidate || packageCheckpoint.published_root,
      smokeWorkspace,
      candidateRoot: candidate,
      priorRecords: smoke2,
      requestId: result.request_id,
      attempt: result.attempt ?? result.run_attempt,
      onResult: async (record, records) => {
        if (!candidate || dryRun || skipPublication) return;
        await saveStageCheckpoint(lane, {
          ...checkpoint,
          package_candidate: {
            status: "smoke2-pending",
            source_commit: lane.sourceCommit,
            base_image: baseImageReference(lane),
            base_image_digest: baseDigest(lane),
            candidate_run_id: path.basename(path.dirname(candidate)),
            validation: mergePackageValidation(smoke, [record]),
            smoke2: records,
            build: result,
          },
        });
      },
      dryRun,
      localStatus,
      withLocalStageLock,
      log,
      repoRoot,
      runId,
    });
  }
  if (dryRun) await logPlannedImages({ checkpoint, imageInputsMatch, lane, log });
  let packageRecord;
  if (!dryRun) {
    const recovered =
      candidate &&
      checkpoint.package_candidate?.status === "smoke2-passed" &&
      ["buildkit", "kubernetes"].includes(result.build?.provider);
    if (!recovered) {
      smoke = mergePackageValidation(smoke, smoke2);
      validationFile = validationFile || path.join(smokeWorkspace, "validation.json");
      await mkdir(path.dirname(validationFile), { recursive: true });
      await writeFile(validationFile, JSON.stringify(smoke, null, 2) + "\n");
      if (candidate) {
        await writeFile(
          path.join(candidate, "smoke-2.json"),
          JSON.stringify(smoke2, null, 2) + "\n",
        );
        if (!skipPublication)
          await writeProvenance(lane, candidate, result, validationFile, smoke2);
        if (!skipPublication) {
          checkpoint = {
            ...checkpoint,
            package_candidate: {
              status: "smoke2-passed",
              source_commit: lane.sourceCommit,
              base_image: baseImageReference(lane),
              base_image_digest: baseDigest(lane),
              candidate_run_id: path.basename(path.dirname(candidate)),
              validation: smoke,
              smoke2,
              build: result,
            },
          };
          await saveStageCheckpoint(lane, checkpoint);
        }
      }
    }
    packageRecord = await createPackageRecord({
      packageCheckpoint,
      skipPublication,
      lane,
      baseImageReference,
      baseDigest,
      packageRepositoryUrl,
      smoke,
      result,
      smoke2,
    });
  }
  return { checkpoint, smoke, smoke2, validationFile, packageRecord };
}
