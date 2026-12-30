import { isDeepStrictEqual } from "node:util";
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
  const publishedBuild =
    imageCheckpoint?.status === "published" && result?.build?.provider === "buildkit";
  if (result?.build?.provider === "buildkit") {
    if (publishedBuild) {
      if (
        provenance !== `/metadata/runs/${result.run_id}/${lane.id}/${distribution}/provenance.json`
      )
        return false;
      runId = result.run_id;
      packagingCommit = result.packaging_commit;
    }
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
      if (publishedBuild) {
        const signed = JSON.parse(
          await readFile(path.join(directory, "assets", "build-proof.json"), "utf8"),
        );
        if (
          record.run_id !== runId ||
          record.packaging_commit !== packagingCommit ||
          record.lane !== lane.id ||
          record.package_provenance !== result.package_provenance ||
          !isDeepStrictEqual(record.build, result.build) ||
          !isDeepStrictEqual(signed, result.build)
        )
          throw new Error("Published image identity conflict");
      }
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
