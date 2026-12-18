#!/usr/bin/env node
import path from "node:path";
import { randomUUID } from "node:crypto";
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
  const worktree = (
    await run("git", ["-C", publishRoot, "rev-parse", "--is-inside-work-tree"], {
      capture: true,
    })
  ).stdout.trim();
  if (worktree !== "true")
    throw new Error(
      `publication root is not a Git worktree: ${publishRoot} (${worktree || "unknown"})`,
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
    await writeActiveGeneration({
      metadataPath: path.join(publishRoot, "metadata/active-generation.json"),
      generation,
    });
    console.log(
      `${rpmOnly ? "Published RPM candidate" : "Published candidate"} ${candidate} as generation ${generation}`,
    );
  } finally {
    await releaseLock();
  }
}
