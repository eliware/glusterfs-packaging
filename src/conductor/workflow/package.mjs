import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { default as run } from "../../lib/run.mjs";
import { default as runInteractive } from "../../lib/run-interactive.mjs";
import { default as writeCandidateManifest } from "../../candidate-readiness/write.mjs";
import createPackageBuildArguments from "./build-arguments.mjs";
import writePackageBuildResult from "./result-writer.mjs";
import readBuildkitSettings from "./buildkit-settings.mjs";
import runBuildx from "./buildx.mjs";
import validatePackageWorkflow from "./validation.mjs";
import verifyPackageSourceRevision from "./revision.mjs";
import preparePackageWorkflowOutput from "./output.mjs";

export default async function buildPackageWorkflow(overrides = {}) {
  const environment = overrides.environment || process.env;
  const execute = overrides.run || run;
  const executeInteractive = overrides.runInteractive || runInteractive;
  const makeDirectory = overrides.mkdir || mkdir;
  const read = overrides.readFile || readFile;
  const list = overrides.readdir || readdir;
  const write = overrides.writeFile || writeFile;
  const writeManifest = overrides.writeCandidateManifest || writeCandidateManifest;
  const {
    sourceRoot,
    outputRoot,
    workflowRevision,
    conductorRevision,
    requestId,
    runId,
    attempt,
    builderImage,
    upstreamCommit,
    lane,
  } = validatePackageWorkflow(environment);
  await verifyPackageSourceRevision({ sourceRoot, conductorRevision, execute });
  const logPath = await preparePackageWorkflowOutput({ outputRoot, makeDirectory });
  const build = async (builderName) => {
    await executeInteractive(
      "docker",
      createPackageBuildArguments({
        environment,
        output: outputRoot,
        builderName,
        builderImage,
        sourceRoot,
      }),
      { cwd: sourceRoot, logFile: logPath },
    );
    const manifest = await writePackageBuildResult({
      environment,
      builderImage,
      sourceCommit: upstreamCommit,
      outputRoot,
      requestId,
      lane,
      workflowRevision,
      conductorRevision,
      runId,
      attempt,
      read,
      write,
      writeManifest,
      readdir: list,
      stat: overrides.stat || stat,
    });
    return { outputRoot, builderName, manifest };
  };
  if (environment.ARC_BUILD_POOL === "1") {
    await execute("configure-buildx", []);
    return build("arc-buildkit");
  }
  const { endpoint, tls } = await readBuildkitSettings(environment, read);
  const builderName = `package-${runId}-${attempt}`;
  const createArguments = [
    "buildx",
    "create",
    "--name",
    builderName,
    "--driver",
    "remote",
    "--use",
  ];
  for (const option of tls) createArguments.push("--driver-opt", option);
  if (environment.BUILDKIT_TLS_SERVER_NAME)
    createArguments.push("--driver-opt", `servername=${environment.BUILDKIT_TLS_SERVER_NAME}`);
  createArguments.push(endpoint);
  return runBuildx({ execute, builderName, createArguments, build: () => build(builderName) });
}
