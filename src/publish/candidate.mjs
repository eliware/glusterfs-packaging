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
import readCandidateOptions from "./candidate/options.mjs";
import publishCandidatePackages from "./candidate/package/artifacts.mjs";
import withCandidatePublicationLock from "./candidate/lock.mjs";
export default async function publishCandidate() {
  const {
    candidate,
    debRoot,
    digest,
    image,
    mode,
    packageFormat,
    distribution,
    suite,
    packageOnly,
    provenanceRoot,
    provenanceUrl,
    rpmDir,
    rpmOnly,
    version,
    publishRoot,
  } = readCandidateOptions(process.argv, env);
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
      const validationFile = await publishCandidatePackages({
        candidate,
        containerValidationFile: env("CONTAINER_VALIDATION_FILE", ""),
        copyOptional,
        copyProvenance,
        copyRelease,
        debRoot,
        distribution,
        suite,
        env,
        exists,
        mode,
        readdir,
        releaseTarget,
        rpmDir,
        switchTarget,
        version,
      });
      const containerValidationFile = env("CONTAINER_VALIDATION_FILE", "");
      if (mode === "preview") await removeExpiredPreviewGenerations();
      if (!rpmOnly && !packageOnly)
        await publishFullCandidateCatalog({
          candidate,
          containerValidationFile,
          digest,
          generation,
          image,
          mode,
          provenanceUrl,
          publishRoot,
          repoRoot,
          removeMisplacedDebPreview,
          runInteractive,
          validationFile,
          version,
          env,
        });
      if (packageOnly)
        await publishPackageCatalog({
          candidate,
          generation,
          mode,
          packageFormat,
          provenanceUrl,
          publishRoot,
          repoRoot,
          runInteractive,
          validationFile: env("VALIDATION_FILE", ""),
          version,
          env,
        });
      await copyOptional(
        path.join(repoRoot, "artifacts/keys/RPM-GPG-KEY-ELIWARE-GLUSTER"),
        path.join(publishRoot, "keys/RPM-GPG-KEY-ELIWARE-GLUSTER"),
      );
      await writeGenerationRecord();
      await writeActiveGeneration({
        metadataPath: path.join(publishRoot, "metadata/active-generation.json"),
        generation,
      });
      console.log(
        `${rpmOnly ? "Published RPM candidate" : "Published candidate"} ${candidate} as generation ${generation}`,
      );
    },
  });
}
