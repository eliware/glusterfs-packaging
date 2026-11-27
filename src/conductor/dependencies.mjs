import path from "node:path";
import { appendFile, mkdir, readFile, writeFile, rm, readdir } from "node:fs/promises";
import { atomicWrite, env, exists, repoRoot, run, runInteractive, tempDir } from "../lib.mjs";
import { METADATA_VERSION } from "../metadata/version.mjs";
import { assertValidationRecord, markPublicationVerified } from "../validation-schema.mjs";
import { notifyConductor } from "../discord-notifier.mjs";
import { generateReleaseReport } from "../release/report.mjs";
import { DockerHubRateLimitError, DockerHubUnavailableError } from "../docker-hub/quota.mjs";
import { GitHubRateLimitError } from "../github-quota.mjs";
import { hasRequiredImageFailure } from "../lane-config.mjs";
import { isoTimestamp, parseJson, stringifyJson } from "../serialization.mjs";
import { CONDUCTOR_HELP } from "./cli.mjs";
import createLocalStageLock from "./stage/lock.mjs";
import validatePublishedArtifacts from "./final-validation.mjs";
import writeConductorRunState from "./write/run-state.mjs";
import createLaneExecution from "./create-lane-execution.mjs";
import resolveRunContext from "./resolve-run/context.mjs";
import executeRunWorkflow from "./execute-run-workflow.mjs";
import reconcileConductorCatalog from "./reconcile-catalog.mjs";
import completeConductorRun from "./complete/conductor-run.mjs";
import acquireRunLock from "./acquire-run-lock.mjs";
import handleRunFailure from "./handle-run-failure.mjs";
import cleanupConductorRun from "./cleanup-run.mjs";
import retryUpstreamOperation from "./retry-upstream.mjs";
import validatePublicationStages from "./validate-publication-stages.mjs";
import createConductorRuntime from "./runtime.mjs";
import readConductorOptions from "./options.mjs";

export default function createConductorDependencies() {
  return {
    processObject: process,
    consoleObject: console,
    path,
    appendFile,
    mkdir,
    readFile,
    writeFile,
    rm,
    readdir,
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
    acquireRunLock,
    handleRunFailure,
    cleanupConductorRun,
    retryUpstreamOperation,
    validatePublicationStages,
    createConductorRuntime,
    readConductorOptions,
  };
}
