import { default as publicationFile } from "../publication/paths/file.mjs";
import path from "node:path";
import verifyBuildProof from "../verify/build-proof.mjs";
import reconcileImagePublication from "./image/reconcile-publication.mjs";

export default async function selectLaneImageJobs({
  lane,
  checkpoint,
  targets,
  imageInputsMatch,
  env,
  exists,
  run,
  readFile,
  repoRoot,
  log,
}) {
  const images = [];
  const imageJobs = [];
  for (const [distribution, baseKey, repositoryName] of targets) {
    const imageCheckpoint = checkpoint.images?.[distribution];
    const expectedImage = `ghcr.io/eliware/${repositoryName}:${lane.version}`;
    if (imageCheckpoint?.pending_publication) {
      const pendingResult = imageCheckpoint.pending_publication.result;
      if (pendingResult?.build?.provider === "buildkit") {
        if (!pendingResult.build_proof_dir || !readFile)
          throw new Error("pending image publication has no readable signed build proof");
        await verifyBuildProof({ candidateDir: pendingResult.build_proof_dir, run });
        const proof = JSON.parse(
          await readFile(path.join(pendingResult.build_proof_dir, "build-proof.json"), "utf8"),
        );
        if (JSON.stringify(proof) !== JSON.stringify(pendingResult.build))
          throw new Error("pending image build proof does not match its result");
      }
      const recoveredResult = await reconcileImagePublication({
        pending: imageCheckpoint.pending_publication,
        expectedImage,
        lane,
        distribution,
        authFile: env("CONDUCTOR_GHCR_AUTH_FILE", ""),
        run,
      });
      imageJobs.push({ distribution, baseKey, repositoryName, recoveredResult });
      log(`${lane.id}: image publication reconciled`, distribution);
      continue;
    }
    const provenance = imageCheckpoint?.provenance || imageCheckpoint?.result?.provenance;
    const provenanceExists = provenance
      ? await exists(
          publicationFile(env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository"), provenance),
        )
      : false;
    let provenanceValid = false;
    if (provenanceExists && run && readFile && repoRoot) {
      try {
        const directory = path.dirname(
          publicationFile(env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository"), provenance),
        );
        await run("node", [path.join(repoRoot, "bin/verify-provenance.mjs"), directory], {
          capture: true,
        });
        const document = JSON.parse(
          await readFile(path.join(directory, "provenance.json"), "utf8"),
        );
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
    if (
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
      })
    ) {
      images.push(imageCheckpoint.result);
      log(`${lane.id}: image skipped`, `${distribution} checkpoint valid`);
      continue;
    }
    imageJobs.push({ distribution, baseKey, repositoryName });
  }
  return { images, imageJobs };
}
