import { isDeepStrictEqual } from "node:util";
import path from "node:path";
import publicationFile from "../../publication/paths/file.mjs";
import verifyBuildProof from "../../verify/build-proof.mjs";
import verifyIdentity from "./identity.mjs";
export default async function checkpointProof({
  imageCheckpoint,
  lane,
  runId: currentRun,
  packagingCommit: currentCommit,
  distribution,
  expectedImage,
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
  const result = imageCheckpoint?.result;
  const { identityValid, publishedBuild, runId, packagingCommit } = verifyIdentity({
    imageCheckpoint,
    lane,
    runId: currentRun,
    packagingCommit: currentCommit,
    distribution,
    provenance,
  });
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
  return { identityValid, provenanceValid };
}
