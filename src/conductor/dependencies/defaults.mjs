import verifyStorage from "../package/jobs/exchange.mjs";
import path from "node:path";
import {
  appendFile,
  cp,
  lstat,
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { default as atomicWrite } from "../../lib/atomic-write.mjs";
import { default as env } from "../../lib/env.mjs";
import { default as exists } from "../../lib/exists.mjs";
import { repoRoot } from "../../lib/values.mjs";
import { default as run } from "../../lib/run.mjs";
import { default as runInteractive } from "../../lib/run-interactive.mjs";
import { default as tempDir } from "../../lib/temp-dir.mjs";
import { METADATA_VERSION } from "../../metadata/version/value.mjs";
import { default as assertValidationRecord } from "../../validation-schema/assert-record.mjs";
import { default as markPublicationVerified } from "../../validation-schema/publication-status.mjs";
import { default as notifyConductor } from "../../discord-notifier/notify.mjs";
import { default as generateReleaseReport } from "../../release/report/generate.mjs";
import { DockerHubRateLimitError } from "../../docker-hub/quota/errors.mjs";
import { DockerHubUnavailableError } from "../../docker-hub/quota/errors.mjs";
import { GitHubRateLimitError } from "../../github-quota.mjs";
import { default as hasRequiredImageFailure } from "../../lane-config/required-failure.mjs";
import { default as isoTimestamp } from "../../serialization/iso-timestamp.mjs";
import { default as parseJson } from "../../serialization/parse-json.mjs";
import { default as stringifyJson } from "../../serialization/stringify-json.mjs";
import { CONDUCTOR_HELP } from "../cli.mjs";
import createLocalStageLock from "../stage/lock.mjs";
import validatePublishedArtifacts from "../final-validation.mjs";
import writeConductorRunState from "../write/run-state.mjs";
import createLaneExecution from "../create-lane/execution.mjs";
import resolveRunContext from "../resolve-run/context.mjs";
import executeRunWorkflow from "../execute-run-workflow.mjs";
import reconcileConductorCatalog from "../reconcile-catalog.mjs";
import completeConductorRun from "../complete/conductor-run.mjs";
import finalizePublication from "../finalize-publication.mjs";
import generateRepositoryIndex from "../../generate-repository-index.mjs";
import writeReleaseManifest from "../../write/release-manifest.mjs";
import acquireRunLock from "../acquire-run-lock.mjs";
import handleRunFailure from "../handle-run-failure.mjs";
import cleanupConductorRun from "../cleanup-run.mjs";
import retryUpstreamOperation from "../retry-upstream.mjs";
import validatePublicationStages from "../validate-publication-stages.mjs";
import createConductorRuntime from "../runtime.mjs";
import readConductorOptions from "../options.mjs";
import validateConductorRoots from "../validate/roots.mjs";
import createKubernetesClient from "../kubernetes/client.mjs";
import acquireKubernetesLease from "../kubernetes/lease.mjs";
import acquireConductorLease from "../kubernetes/acquire-conductor-lease.mjs";
import loadBuildWorkers from "../workers/config.mjs";
import createBuildWorkerRequest from "../workers/request.mjs";
import reserveBuildWorker from "../workers/reserve.mjs";
import { createSnowflakeGenerator } from "@eliware/common";

export default function createConductorDefaults() {
  return {
    processObject: process,
    consoleObject: console,
    path,
    appendFile,
    cp,
    mkdir,
    readFile,
    writeFile,
    rm,
    readdir,
    rename,
    stat,
    atomicWrite,
    env,
    exists,
    repoRoot,
    run,
    runInteractive,
    tempDir,
    METADATA_VERSION,
    assertValidationRecord,
    markPublicationVerified,
    notifyConductor,
    generateReleaseReport,
    DockerHubRateLimitError,
    DockerHubUnavailableError,
    GitHubRateLimitError,
    hasRequiredImageFailure,
    isoTimestamp,
    parseJson,
    stringifyJson,
    CONDUCTOR_HELP,
    createLocalStageLock,
    validatePublishedArtifacts,
    writeConductorRunState,
    createLaneExecution,
    resolveRunContext,
    executeRunWorkflow,
    reconcileConductorCatalog,
    completeConductorRun,
    finalizePublication: (options) =>
      finalizePublication({
        ...options,
        generateIndex: generateRepositoryIndex,
        writeManifest: writeReleaseManifest,
        executeInteractive: runInteractive,
        read: readFile,
        readDir: readdir,
        inspect: lstat,
        remove: rm,
        log: console.log,
      }),
    acquireRunLock,
    handleRunFailure,
    cleanupConductorRun,
    retryUpstreamOperation,
    validatePublicationStages,
    createConductorRuntime,
    readConductorOptions,
    verifyStorage,
    validateConductorRoots,
    createKubernetesClient,
    acquireKubernetesLease,
    createReservationId: createSnowflakeGenerator({
      workerId: Number(process.env.CONDUCTOR_SNOWFLAKE_WORKER_ID || 0),
      processId: 3,
    }),
    acquireConductorLease,
    loadBuildWorkers,
    createBuildWorkerRequest,
    reserveBuildWorker,
    createRequestId: createSnowflakeGenerator({
      workerId: Number(process.env.CONDUCTOR_SNOWFLAKE_WORKER_ID || 0),
      processId: 2,
    }),
  };
}
