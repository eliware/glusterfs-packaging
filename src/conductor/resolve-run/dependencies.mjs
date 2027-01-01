import identifiers from "./identifiers.mjs";
import crypto from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { default as readMetadata } from "../../metadata/io/read.mjs";
import { METADATA_VERSION } from "../../metadata/version/value.mjs";
import { default as assertMetadataVersion } from "../../metadata/version/assert/version.mjs";
import checkGitHubRateLimit from "../../github-quota.mjs";
import { default as packageCheckpointInputsMatch } from "../../package/validation/checkpoint-inputs-match.mjs";
import createConductorStatus from "../logging.mjs";
import { default as buildLanes } from "../../lane-config/build.mjs";
import { default as compactTimestamp } from "../../serialization/compact-timestamp.mjs";
import { default as dateStamp } from "../../serialization/date-stamp.mjs";
import startConductorRun from "../start-run.mjs";
import resolveConductorRunInputs from "./inputs.mjs";
export default function createResolveDependencies(dependencies) {
  const services = {
    crypto,
    ...identifiers(),
    mkdir,
    readFile,
    readMetadata,
    metadataVersion: METADATA_VERSION,
    assertMetadataVersion,
    checkGitHubRateLimit,
    packageCheckpointInputsMatch,
    createConductorStatus,
    buildLanes,
    compactTimestamp,
    dateStamp,
    startConductorRun,
    resolveConductorRunInputs,
    ...dependencies,
  };
  return services;
}
