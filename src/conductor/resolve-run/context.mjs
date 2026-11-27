import crypto from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { readMetadata } from "../../metadata/io.mjs";
import { METADATA_VERSION, assertMetadataVersion } from "../../metadata/version.mjs";
import checkDockerHubPreflight from "../../docker-hub/preflight.mjs";
import checkGitHubRateLimit from "../../github-quota.mjs";
import { isDockerHubReference } from "../../docker-hub/quota.mjs";
import { packageCheckpointInputsMatch } from "../../package/validation.mjs";
import createConductorStatus from "../logging.mjs";
import { buildLanes } from "../../lane-config.mjs";
import { compactTimestamp, dateStamp } from "../../serialization.mjs";
import { dockerAuthFile } from "../../docker-hub/auth.mjs";
import {
  assertFloatingBaseImageReferences,
  DEFAULT_BASE_IMAGES,
  resolveBaseImageDigests,
} from "../../base-image-inputs.mjs";
import isImageCheckpointValid from "../../image/checkpoint.mjs";
import startConductorRun from "../start-run.mjs";
import resolveConductorRunInputs from "./inputs.mjs";

export default async function resolveRunContext({ options, runtime, dependencies }) {
  const services = {
    crypto,
    mkdir,
    readFile,
    readMetadata,
    metadataVersion: METADATA_VERSION,
    assertMetadataVersion,
    checkDockerHubPreflight,
    checkGitHubRateLimit,
    isDockerHubReference,
    packageCheckpointInputsMatch,
    createConductorStatus,
    buildLanes,
    compactTimestamp,
    dateStamp,
    dockerAuthFile,
    assertFloatingBaseImageReferences,
    defaultBaseImages: DEFAULT_BASE_IMAGES,
    resolveBaseImageDigests,
    isImageCheckpointValid,
    startConductorRun,
    resolveConductorRunInputs,
    ...dependencies,
  };
  const runContext = await services.startConductorRun({
    compactTimestamp: services.compactTimestamp,
    randomUUID: services.crypto.randomUUID.bind(services.crypto),
    stateRoot: options.config.stateRoot,
    mkdir: services.mkdir,
    createConductorStatus: services.createConductorStatus,
    log: runtime.log,
    dryRun: options.dryRun,
    readFile: services.readFile,
    readMetadata: services.readMetadata,
    stateFile: options.config.stateFile,
    metadataVersion: services.metadataVersion,
    assertMetadataVersion: services.assertMetadataVersion,
  });
  const resolvedInputs = await services.resolveConductorRunInputs({
    env: dependencies.env,
    log: runtime.log,
    retryUpstream: runtime.retryUpstream,
    run: dependencies.run,
    checkGitHubRateLimit: services.checkGitHubRateLimit,
    checkDockerHubPreflight: services.checkDockerHubPreflight,
    resolveBaseImageDigests: services.resolveBaseImageDigests,
    dockerAuthFile: services.dockerAuthFile,
    isDockerHubReference: services.isDockerHubReference,
    defaultBaseImages: services.defaultBaseImages,
    assertFloatingBaseImageReferences: services.assertFloatingBaseImageReferences,
    dateStamp: services.dateStamp,
    buildLanes: services.buildLanes,
    force: options.force,
    packageCheckpointInputsMatch: services.packageCheckpointInputsMatch,
    isImageCheckpointValid: services.isImageCheckpointValid,
  });
  return { runContext, resolvedInputs };
}
