import { createSnowflakeGenerator } from "@eliware/common";
import crypto from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { default as readMetadata } from "../../metadata/io/read.mjs";
import { METADATA_VERSION } from "../../metadata/version/value.mjs";
import { default as assertMetadataVersion } from "../../metadata/version/assert/version.mjs";
import checkDockerHubPreflight from "../../docker-hub/preflight.mjs";
import checkGitHubRateLimit from "../../github-quota.mjs";
import { default as isDockerHubReference } from "../../docker-hub/quota/reference.mjs";
import { default as packageCheckpointInputsMatch } from "../../package/validation/checkpoint-inputs-match.mjs";
import createConductorStatus from "../logging.mjs";
import { default as buildLanes } from "../../lane-config/build.mjs";
import { default as compactTimestamp } from "../../serialization/compact-timestamp.mjs";
import { default as dateStamp } from "../../serialization/date-stamp.mjs";
import { default as dockerAuthFile } from "../../docker-hub/auth/file.mjs";
import { default as assertFloatingBaseImageReferences } from "../../base-image-inputs/assert-floating.mjs";
import { DEFAULT_BASE_IMAGES } from "../../base-image-inputs/default-images.mjs";
import { default as resolveBaseImageDigests } from "../../base-image-inputs/resolve-digests.mjs";
import isImageCheckpointValid from "../../image/checkpoint.mjs";
import startConductorRun from "../start-run.mjs";
import resolveConductorRunInputs from "./inputs.mjs";
export default function createResolveDependencies(dependencies) {
  const services = {
    crypto,
    createRunId: createSnowflakeGenerator({
      workerId: Number(process.env.CONDUCTOR_SNOWFLAKE_WORKER_ID || 0),
      processId: 7,
    }),
    createRequestId: createSnowflakeGenerator({
      workerId: Number(process.env.CONDUCTOR_SNOWFLAKE_WORKER_ID || 0),
      processId: 8,
    }),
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
  return services;
}
