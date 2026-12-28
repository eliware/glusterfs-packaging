#!/usr/bin/env node
import path from "node:path";
import { mkdir, readdir } from "node:fs/promises";
import acquirePublicationLock from "../publication/lock.mjs";
import { default as env } from "../lib/env.mjs";
import { default as exists } from "../lib/exists.mjs";
import { repoRoot } from "../lib/values.mjs";
import { default as run } from "../lib/run.mjs";
import { default as runInteractive } from "../lib/run-interactive.mjs";
import writeActiveGeneration from "./candidate/active-generation.mjs";
import switchPublicationTarget from "../publication/switch.mjs";
import createCandidateFilesystem from "./candidate/filesystem.mjs";
import removeMisplacedDebPreviewFromRoot from "./candidate/retention/misplaced-deb.mjs";
import removeExpiredPreviewGenerationsFromRoot from "./candidate/retention/expired-previews.mjs";
import createPublicationContext from "./candidate/context.mjs";
import publishFullCandidateCatalog from "./candidate/full-catalog.mjs";
import publishPackageCatalog from "./candidate/package/catalog.mjs";
import publishCandidatePackages from "./candidate/package/artifacts.mjs";
import withCandidatePublicationLock from "./candidate/lock.mjs";
import publishCandidateGeneration from "./candidate/publish.mjs";
export default async function publishCandidate(options) {
  const { candidate, mode, packageFormat, provenanceRoot, version, publishRoot } = options;
  const { generation, generationRoot, releaseTarget } = await createPublicationContext({
    publishRoot,
    exists,
    run,
  });
  const switchTarget = (target, source) => switchPublicationTarget(target, source, generation);
  const { copyRelease, copyOptional, copyProvenance, writeGenerationRecord } =
    createCandidateFilesystem({
      candidate,
      generation,
      generationRoot,
      mode,
      packageFormat,
      provenanceRoot,
      publishRoot,
      releaseTarget,
      version,
      exists,
    });
  const retentionOptions = { candidate, mode, packageFormat, publishRoot, releaseTarget };
  const removeMisplacedDebPreview = () => removeMisplacedDebPreviewFromRoot(retentionOptions);
  const removeExpiredPreviewGenerations = () =>
    removeExpiredPreviewGenerationsFromRoot(retentionOptions);
  await withCandidatePublicationLock({
    publishRoot,
    acquireLock: acquirePublicationLock,
    publish: async () => {
      await mkdir(path.join(publishRoot, "keys"), {
        recursive: true,
      });
      await mkdir(path.join(publishRoot, "metadata"), {
        recursive: true,
      });
      await mkdir(generationRoot, {
        recursive: true,
      });
      const published = await publishCandidateGeneration({
        options: { ...options, releaseTarget },
        generation,
        containerValidationFile: env("CONTAINER_VALIDATION_FILE", ""),
        publishRoot,
        repoRoot,
        env,
        exists,
        readdir,
        runInteractive,
        publishPackages: publishCandidatePackages,
        publishFull: publishFullCandidateCatalog,
        publishPackage: publishPackageCatalog,
        removeExpiredPreviewGenerations,
        removeMisplacedDebPreview,
        switchTarget,
        copyRelease,
        copyOptional,
        copyProvenance,
        writeGenerationRecord,
        writeActiveGeneration,
      });
      console.log(
        `${published.rpmOnly ? "Published RPM candidate" : "Published candidate"} ${published.candidate} as generation ${published.generation}`,
      );
    },
  });
}
