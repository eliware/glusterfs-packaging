import path from "node:path";
import publicationFile from "../../publication/paths/file.mjs";
import verifyBuildProof from "../../verify/build-proof.mjs";
import validateImageSmoke from "../run/image/buildkit/validation.mjs";
import validateImageBuildRecord from "../image/buildkit/validate-build-record.mjs";
import expectedImageLabels from "../image/expected-labels.mjs";

export default async function reuseImageCheckpoint({
  imageCheckpoint,
  checkpoint,
  lane,
  runId,
  packagingCommit,
  distribution,
  baseKey,
  expectedImage,
  imageInputsMatch,
  env,
  exists,
  run,
  readFile,
  repoRoot,
}) {
  const provenance = imageCheckpoint?.provenance || imageCheckpoint?.result?.provenance;
  const provenancePath = provenance
    ? publicationFile(env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository"), provenance)
    : undefined;
  const provenanceFileExists = provenancePath ? await exists(provenancePath) : false;
  let identityValid = true;
  const result = imageCheckpoint?.result;
  if (result?.build?.provider === "buildkit") {
    try {
      validateImageSmoke({
        validation: result.container_validation,
        runId,
        lane,
        distribution,
        identity: {
          run_id: runId,
          lane: lane.id,
          request_id: result.request_id,
          attempt: result.attempt,
          distribution,
          stage: "smoke-3",
          source_commit: lane.sourceCommit,
          candidate_digest: result.digest,
        },
        expectedLabels: expectedImageLabels({ lane, distribution, fields: result }),
        requireStoredIdentity: true,
      });
      validateImageBuildRecord({
        build: result.build,
        lane,
        distribution,
        result,
        packagingCommit,
      });
    } catch {
      identityValid = false;
    }
  } else if (result?.build && result.build.provider !== "actions") {
    identityValid = false;
  }
  let provenanceValid = false;
  if (identityValid && provenanceFileExists && run && readFile && repoRoot) {
    try {
      const directory = path.dirname(provenancePath);
      await run("node", [path.join(repoRoot, "bin/verify-provenance.mjs"), directory], {
        capture: true,
      });
      const document = JSON.parse(await readFile(path.join(directory, "provenance.json"), "utf8"));
      const record = document.record;
      const directProofValid =
        !record?.build ||
        (record.build.provider === "buildkit" && record.build.manifest_digest === record.digest);
      if (!directProofValid) throw new Error("image BuildKit proof does not match its digest");
      if (record?.build)
        await verifyBuildProof({ candidateDir: path.join(directory, "assets"), run });
      provenanceValid =
        record?.kind === "image" &&
        record.image === expectedImage &&
        record.digest === imageCheckpoint.result?.digest &&
        record.source?.commit === lane.sourceCommit &&
        record.distribution === distribution;
    } catch {
      provenanceValid = false;
    }
  }
  const inputsMatch = Boolean(
    imageCheckpoint &&
    identityValid &&
    imageInputsMatch({
      checkpoint: imageCheckpoint,
      lane,
      distribution,
      baseKey,
      packageCandidate:
        checkpoint.package?.candidate_id ||
        checkpoint.package_candidate ||
        `${lane.id}-${lane.version}`,
      provenanceExists: provenanceValid,
      expectedImage,
    }),
  );
  return inputsMatch;
}
