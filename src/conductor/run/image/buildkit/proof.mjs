import createImageBuildProof from "../../../image/buildkit/proof.mjs";

export default async function createSignedImageBuildProof({
  requestId,
  attempt,
  lane,
  distribution,
  fields,
  worker,
  buildArgs,
  output,
  logFile,
  digest,
  proofDirectory,
  environment,
  readFile,
  writeFile,
  openFile,
  run,
  signBuildProof,
  verifyBuildProof,
}) {
  const proof = await createImageBuildProof({
    requestId,
    attempt,
    lane,
    distribution,
    fields,
    builderDigest: worker.builderDigest,
    buildArgs,
    output,
    logFile,
    manifestDigest: digest,
    read: readFile,
    write: writeFile,
    openFile,
  });
  const files = await signBuildProof({
    candidateDir: proofDirectory,
    proof,
    format: lane.format,
    env: (name, fallback = "") => environment[name] ?? fallback,
    run,
    writeFile,
  });
  await verifyBuildProof({ candidateDir: proofDirectory, run });
  return { proof, files };
}
