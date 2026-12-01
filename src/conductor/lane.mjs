import path from "node:path";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import withImageValidationFile from "./image/validation-file.mjs";

/**
 * Create the publication callback used by a lane's image stage.
 * Keeping catalog mutation here makes the lane coordinator responsible only
 * for deciding what to build and recording the result.
 */
export default function createLaneImageRecorder({
  baseImages,
  baseImageDigests,
  enqueuePublication,
  lane,
  pathRoot,
  repoRoot,
  runId,
  runInteractive,
  tempDir,
  validationFile,
}) {
  return async function recordImage(
    imageResult,
    distribution,
    provenanceUrl,
    imageBaseKey,
    packageProvenanceUrl,
  ) {
    if (!imageResult?.image || !imageResult?.digest)
      throw new Error(`image workflow returned no immutable digest for ${distribution}`);
    const active = JSON.parse(
      await readFile(path.join(pathRoot, "metadata/active-generation.json"), "utf8"),
    );
    const output = path.join(
      pathRoot,
      "metadata",
      `catalog.json.${runId}-${lane.id}-${distribution}.next`,
    );
    await withImageValidationFile({
      containerValidation: imageResult.container_validation,
      tempDir,
      writeFile,
      removePath: rm,
      run: async (containerValidationFile) => {
        await enqueuePublication(`${lane.id}/${distribution}`, async () => {
          const catalogArgs = [
            path.join(repoRoot, "bin/write-catalog.mjs"),
            "--output",
            output,
            "--publish-root",
            pathRoot,
            "--channel",
            lane.channel,
            "--version",
            lane.version,
            "--built",
            new Date().toISOString(),
            "--image",
            imageResult.image,
            "--digest",
            imageResult.digest,
            "--candidate",
            `${lane.id}-${lane.version}`,
            "--package-candidate",
            `${lane.id}-${lane.version}`,
            "--generation",
            active.generation,
            "--source-ref",
            lane.sourceRef,
            "--source-commit",
            lane.sourceCommit,
            "--validation-file",
            validationFile,
            "--container-validation-file",
            containerValidationFile,
            "--distribution",
            distribution,
            ...(lane.suite ? ["--suite", lane.suite] : []),
            "--provenance",
            provenanceUrl,
            "--package-provenance",
            packageProvenanceUrl,
            "--base-image-digest",
            imageResult.base_image_digest || baseImageDigests[imageBaseKey],
            "--base-image",
            imageResult.base_image || baseImages[imageBaseKey],
          ];
          await runInteractive("node", catalogArgs, {
            env: process.env,
            silent: true,
          });
          await rename(output, path.join(pathRoot, "metadata/catalog.json"));
          await runInteractive(
            "node",
            [path.join(repoRoot, "bin/generate-repository-index.mjs"), "--root", pathRoot],
            {
              silent: true,
            },
          );
          await runInteractive(
            "node",
            [
              path.join(repoRoot, "bin/write-release-manifest.mjs"),
              "--root",
              pathRoot,
              "--generation",
              active.generation,
            ],
            {
              silent: true,
            },
          );
        });
      },
    });
  };
}
