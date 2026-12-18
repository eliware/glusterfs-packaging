import { default as publicationFile } from "../publication/paths/file.mjs";
import path from "node:path";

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
    const provenance = imageCheckpoint?.provenance || imageCheckpoint?.result?.provenance;
    const provenanceExists = provenance
      ? await exists(
          publicationFile(env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository"), provenance),
        )
      : false;
    const expectedImage = `ghcr.io/eliware/${repositoryName}:${lane.version}`;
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
