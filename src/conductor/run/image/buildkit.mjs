import path from "node:path";
import publishOciImage from "../../image/publish-oci.mjs";
import completeImageBuild from "../../image/buildkit/complete.mjs";
import loadImageBuildIdentity from "./buildkit/identity.mjs";
import runImageSmoke from "./buildkit/smoke.mjs";
import createSignedImageBuildProof from "./buildkit/proof.mjs";
import exportImageCandidate from "./buildkit/export-candidate.mjs";
import createImageBuildPaths from "./buildkit/paths.mjs";
import isImageBuildRetrySafe from "./buildkit/retry-safe.mjs";
export default async function runBuildKitImage({
  lane,
  distribution,
  fields,
  repoRoot,
  runId,
  workspaceRoot,
  imageResultFile,
  imageBuildLog,
  smokeEnvironment,
  createRequestId,
  reserveBuildWorker,
  createImageBuildContext,
  runBuildctl,
  run,
  mkdir,
  exists,
  rm,
  readFile,
  writeFile,
  signBuildProof,
  verifyBuildProof,
  openFile,
  skipPublication,
  signal,
}) {
  const { requestId, attempt } = await loadImageBuildIdentity({
    file: `${imageResultFile}.request.json`,
    runId,
    lane: lane.id,
    distribution,
    createRequestId,
    exists,
    readFile,
    writeFile,
    beforeRetry: (previous) =>
      isImageBuildRetrySafe(previous, { workspaceRoot, runId, lane: lane.id, exists }),
  });
  const { output, contextRoot, proofDirectory } = createImageBuildPaths({
    workspaceRoot,
    runId,
    lane: lane.id,
    requestId,
    attempt,
  });
  if (await exists(output)) throw new Error(`${lane.id}/${distribution} OCI export needs recovery`);
  if (await exists(proofDirectory))
    throw new Error(`${lane.id}/${distribution} image proof needs recovery`);
  const context = await createImageBuildContext({
    sourceRoot: repoRoot,
    contextRoot,
    lane,
    distribution,
    packageRepositoryRoot: fields.package_repository_root,
    packageSigningKeyRoot: fields.package_signing_key_root,
  });
  await mkdir(path.dirname(output), { recursive: true });
  const {
    worker,
    image: sourceImage,
    source,
    labels,
    buildArgs,
  } = await exportImageCandidate({
    lane,
    distribution,
    fields,
    requestId,
    signal,
    reserveBuildWorker,
    runBuildctl,
    context,
    output,
    logFile: imageBuildLog,
    run,
    rm,
  });
  await mkdir(proofDirectory, { recursive: true });
  const { proof: build, files: proofFiles } = await createSignedImageBuildProof({
    requestId,
    attempt,
    lane,
    distribution,
    fields,
    worker,
    buildArgs,
    output,
    logFile: imageBuildLog,
    digest: sourceImage.digest,
    proofDirectory,
    environment: smokeEnvironment,
    readFile,
    writeFile,
    openFile,
    run,
    signBuildProof,
    verifyBuildProof,
  });
  const validation = await runImageSmoke({
    runId,
    lane,
    distribution,
    environment: smokeEnvironment,
    repoRoot,
    imageResultFile,
    requestId,
    attempt,
    source,
    digest: sourceImage.digest,
    expectedLabels: labels,
    actualLabels: sourceImage.labels,
    signal,
    run,
    rm,
    readFile,
    writeFile,
  });
  return completeImageBuild({
    lane,
    distribution,
    fields,
    runId,
    imageResultFile,
    imageBuildLog,
    requestId,
    attempt,
    build,
    output,
    proofDirectory,
    proofFiles,
    validation,
    source,
    sourceImage,
    labels,
    smokeEnvironment,
    skipPublication,
    publishImage: publishOciImage,
    run,
    writeFile,
  });
}
