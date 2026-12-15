import { publicationFile } from "../publication/paths.mjs";

export default async function selectLaneImageJobs({
  lane,
  checkpoint,
  targets,
  imageInputsMatch,
  env,
  exists,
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
        provenanceExists,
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
