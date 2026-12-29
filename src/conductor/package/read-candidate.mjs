import path from "node:path";
import { isDeepStrictEqual } from "node:util";

export default async function readCandidate({
  lane,
  candidate,
  pendingPackage,
  readFile,
  verifyBuildProof,
  env,
  run,
}) {
  const result = JSON.parse(await readFile(path.join(candidate, "result.json"), "utf8"));
  const saved = pendingPackage.build;
  if (!saved && !result.build) return result;
  await verifyBuildProof({ candidateDir: candidate, run });
  const proof = JSON.parse(await readFile(path.join(candidate, "build-proof.json"), "utf8"));
  const revision = env("CONDUCTOR_SOURCE_REVISION", "");
  if (
    proof.provider !== "buildkit" ||
    !isDeepStrictEqual(proof, result.build) ||
    !isDeepStrictEqual(proof, saved.build) ||
    !/^[a-f0-9]{40}$/.test(revision) ||
    proof.packaging_commit !== revision ||
    proof.source_commit !== lane.sourceCommit ||
    proof.lane !== lane.id ||
    !/^\d+$/.test(proof.request_id) ||
    !Number.isSafeInteger(proof.attempt) ||
    proof.attempt < 1 ||
    proof.request_id !== (pendingPackage.request_id ?? saved.request_id) ||
    proof.attempt !== (pendingPackage.attempt ?? saved.attempt) ||
    proof.inputs.package_version !== lane.packageVersion ||
    proof.inputs.source_ref !== lane.sourceRef ||
    proof.inputs.distribution !== lane.distribution ||
    proof.inputs.gluster_version !== lane.version ||
    result.source_commit !== lane.sourceCommit ||
    result.package_version !== lane.packageVersion
  )
    throw new Error("Package proof does not match the pending request");
  return {
    ...result,
    request_id: proof.request_id,
    attempt: proof.attempt,
    conductor_revision: revision,
  };
}
