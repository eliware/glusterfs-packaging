import path from "node:path";
import createImageBuildArguments from "../../image/buildkit/arguments.mjs";
import publishOciImage from "../../image/publish-oci.mjs";
import expectedImageLabels from "../../image/expected-labels.mjs";
import createImageBuildProof from "../../image/buildkit/proof.mjs";
import completeImageBuild from "../../image/buildkit/complete.mjs";
import exportOciImage from "./export.mjs";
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
  const requestId = createRequestId();
  if (!/^\d+$/.test(requestId || "")) throw new Error("image request ID must be decimal");
  const output = path.join(workspaceRoot, runId, lane.id, "image-exports", `${requestId}.oci.tar`);
  if (await exists(output)) throw new Error(`${lane.id}/${distribution} OCI export needs recovery`);
  const contextRoot = path.join(workspaceRoot, runId, lane.id, "image-contexts", requestId);
  const proofDirectory = path.join(workspaceRoot, runId, lane.id, "image-proofs", requestId);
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
  const source = `oci-archive:${output}:latest`;
  const labels = expectedImageLabels({ lane, distribution, fields });
  const buildArgs = createImageBuildArguments({ lane, distribution, fields });
  const { worker, image: sourceImage } = await exportOciImage({
    lane,
    requestId,
    signal,
    reserveBuildWorker,
    runBuildctl,
    context,
    output,
    source,
    buildArgs,
    logFile: imageBuildLog,
    expectedLabels: labels,
    run,
    rm,
  });
  await mkdir(proofDirectory, { recursive: true });
  const build = await createImageBuildProof({
    requestId,
    attempt: 1,
    lane,
    distribution,
    fields,
    builderDigest: worker.builderDigest,
    buildArgs,
    output,
    logFile: imageBuildLog,
    manifestDigest: sourceImage.digest,
    read: readFile,
    write: writeFile,
    openFile,
  });
  const proofFiles = await signBuildProof({
    candidateDir: proofDirectory,
    proof: build,
    format: lane.format,
    env: (name, fallback = "") => smokeEnvironment[name] ?? fallback,
    run,
    writeFile,
  });
  await verifyBuildProof({ candidateDir: proofDirectory, run });
  const validationFile = `${imageResultFile}.validation.json`;
  const smokeScript = path.join(
    repoRoot,
    lane.format === "deb" ? "bin/container-smoke-deb.mjs" : "bin/container-smoke.mjs",
  );
  await run("node", [smokeScript], {
    capture: true,
    env: {
      ...smokeEnvironment,
      CONDUCTOR_SMOKE_REQUEST_ID: requestId,
      CONDUCTOR_SMOKE_ATTEMPT: "1",
      IMAGE: source,
      IMAGE_TAG: source,
      CONTAINER_VALIDATION_FILE: validationFile,
      PUBLISH_IMAGE: "0",
    },
    signal,
  });
  const validation = JSON.parse(await readFile(validationFile, "utf8"));
  return completeImageBuild({
    lane,
    distribution,
    fields,
    runId,
    imageResultFile,
    imageBuildLog,
    requestId,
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
