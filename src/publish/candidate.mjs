#!/usr/bin/env node
import path from "node:path";
import { randomUUID } from "node:crypto";
import { mkdir, readdir } from "node:fs/promises";
import acquirePublicationLock from "../publication/lock.mjs";
import { atomicWrite, env, exists, repoRoot, run, runInteractive } from "../lib.mjs";
import { withMetadataVersion } from "../metadata/version.mjs";
import switchPublicationTarget from "../publication/switch.mjs";
import createCandidateFilesystem from "./candidate/filesystem.mjs";
import publishFullCandidateCatalog from "./candidate/full-catalog.mjs";
import publishPackageCatalog from "./candidate/package/catalog.mjs";
import readCandidateOptions from "./candidate/options.mjs";
import publishCandidatePackages from "./candidate/package/artifacts.mjs";
export default async function publishCandidate() {
  const {
    candidate,
    debRoot,
    digest,
    image,
    mode,
    packageFormat,
    packageOnly,
    provenanceRoot,
    provenanceUrl,
    rpmDir,
    rpmOnly,
    version,
    publishRoot,
  } = readCandidateOptions(process.argv, env);
  if (!(await exists(publishRoot)))
    throw new Error(`publication root does not exist: ${publishRoot}`);
  const filesystem = (
    await run("findmnt", ["-T", publishRoot, "-n", "-o", "FSTYPE"], {
      capture: true,
    })
  ).stdout.trim();
  if (filesystem !== "fuse.glusterfs")
    throw new Error(
      `publication root is not on a Gluster filesystem: ${publishRoot} (${filesystem || "unknown"})`,
    );
  const releaseTarget = (relativePath) => path.join(publishRoot, relativePath);
  const generation = `${new Date().toISOString().replace(/[-:.]/g, "")}-${process.pid}-${randomUUID().slice(0, 8)}`;
  const generationRoot = path.join(publishRoot, ".generations", generation);
  const switchTarget = (target, source) => switchPublicationTarget(target, source, generation);
  const {
    copyRelease,
    copyOptional,
    copyProvenance,
    removeMisplacedDebPreview,
    writeGenerationRecord,
    removeExpiredPreviewGenerations,
  } = createCandidateFilesystem({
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
  const releaseLock = await acquirePublicationLock(publishRoot);
  try {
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
    await atomicWrite(
      path.join(publishRoot, "metadata/active-generation.json"),
      `${JSON.stringify(
        withMetadataVersion({
          schema: 1,
          generation,
          updated: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
        }),
        null,
        2,
      )}\n`,
    );
    console.log(
      `${rpmOnly ? "Published RPM candidate" : "Published candidate"} ${candidate} as generation ${generation}`,
    );
  } finally {
    await releaseLock();
  }
}
