import { default as env } from "../../lib/env.mjs";
import { default as exists } from "../../lib/exists.mjs";
import { default as imageTargetsForLane } from "../../lane-config/image-targets.mjs";
import { default as publicationFile } from "../../publication/paths/file.mjs";
export default async function logPlannedImages({ checkpoint, imageInputsMatch, lane, log }) {
  for (const [distribution, baseKey, repositoryName] of imageTargetsForLane(lane)) {
    const imageCheckpoint = checkpoint.images?.[distribution];
    const imageProvenance = imageCheckpoint?.provenance || imageCheckpoint?.result?.provenance;
    const imageProvenanceExists = imageProvenance
      ? await exists(
          publicationFile(
            env("PUBLISH_ROOT", "/var/eliware/glusterfs-repository"),
            imageProvenance,
          ),
        )
      : false;
    const image = `ghcr.io/eliware/${repositoryName}:${lane.version}`;
    log(
      `${lane.id}: image ${
        imageInputsMatch({
          checkpoint: imageCheckpoint,
          lane,
          distribution,
          baseKey,
          expectedImage: image,
          packageCandidate:
            checkpoint.package?.candidate_id ||
            checkpoint.package_candidate ||
            `${lane.id}-${lane.version}`,
          provenanceExists: imageProvenanceExists,
        })
          ? "skipped"
          : "planned"
      }`,
      `${distribution} ${image}`,
    );
  }
}
