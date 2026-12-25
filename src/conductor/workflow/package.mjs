import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { default as run } from "../../lib/run.mjs";
import { default as runInteractive } from "../../lib/run-interactive.mjs";
import { default as writeCandidateManifest } from "../../candidate-readiness/write.mjs";
import createPackageBuildArguments from "./arguments.mjs";
import listCandidateFiles from "./list-candidate-files.mjs";

function required(environment, name) {
  const value = environment[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}

export default async function buildPackageWorkflow(overrides = {}) {
  const environment = overrides.environment || process.env;
  const execute = overrides.run || run;
  const executeInteractive = overrides.runInteractive || runInteractive;
  const makeDirectory = overrides.mkdir || mkdir;
  const read = overrides.readFile || readFile;
  const list = overrides.readdir || readdir;
  const write = overrides.writeFile || writeFile;
  const writeManifest = overrides.writeCandidateManifest || writeCandidateManifest;
  const sourceRoot = path.resolve(required(environment, "WORKFLOW_SOURCE_ROOT"));
  const outputRoot = path.resolve(required(environment, "WORKFLOW_OUTPUT_DIR"));
  const workflowRevision = required(environment, "GITHUB_SHA");
  const conductorRevision = required(environment, "CONDUCTOR_REVISION");
  const requestId = required(environment, "REQUEST_ID");
  const runId = required(environment, "GITHUB_RUN_ID");
  const attempt = Number(required(environment, "GITHUB_RUN_ATTEMPT"));
  const builderImage = required(environment, "BUILDER_IMAGE");
  if (!/^[a-f0-9-]{36}$/.test(requestId)) throw new Error("REQUEST_ID must be a UUID");
  if (!Number.isSafeInteger(attempt) || attempt < 1)
    throw new Error("GITHUB_RUN_ATTEMPT must be a positive integer");
  if (!/^[a-f0-9]{40}$/.test(workflowRevision) || !/^[a-f0-9]{40}$/.test(conductorRevision))
    throw new Error("workflow and conductor revisions must be full commit SHAs");
  const expectedBuilder =
    environment.PACKAGE_FORMAT === "rpm"
      ? "ghcr.io/eliware/glusterfs-el10-package-builder@sha256:"
      : environment.TARGET_OS === "ubuntu"
        ? "ghcr.io/eliware/glusterfs-ubuntu-noble-package-builder@sha256:"
        : "ghcr.io/eliware/glusterfs-debian-bookworm-package-builder@sha256:";
  if (
    !builderImage.startsWith(expectedBuilder) ||
    !/^[a-f0-9]{64}$/.test(builderImage.slice(expectedBuilder.length))
  )
    throw new Error("BUILDER_IMAGE must use the approved builder image with a SHA256 digest");
  const source = (
    await execute("git", ["rev-parse", "HEAD"], { capture: true, cwd: sourceRoot })
  ).stdout.trim();
  if (source !== conductorRevision)
    throw new Error("checked out conductor revision does not match the request");
  const upstreamCommit = required(environment, "SOURCE_COMMIT");
  if (!/^[a-f0-9]{40}$/.test(upstreamCommit))
    throw new Error("SOURCE_COMMIT must be a full commit SHA");
  const endpoint = required(environment, "BUILDKIT_HOST");
  const tls = [
    ["BUILDKIT_TLS_CA", "cacert"],
    ["BUILDKIT_TLS_CERT", "cert"],
    ["BUILDKIT_TLS_KEY", "key"],
  ].map(([variable, option]) => `${option}=${required(environment, variable)}`);
  const builderName = `package-${runId}-${attempt}`;
  const logPath = `${outputRoot}.build.log`;
  await makeDirectory(path.dirname(outputRoot), { recursive: true });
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
  let created = false;
  try {
    await execute("docker", createArguments);
    created = true;
    await execute("docker", ["buildx", "inspect", "--bootstrap"]);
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
    await write(path.join(outputRoot, "build.log"), await read(logPath));
    const packageFormat = required(environment, "PACKAGE_FORMAT");
    const channel = required(environment, "CHANNEL");
    const result = {
      package_format: packageFormat,
      channel,
      distribution: required(environment, "TARGET_OS"),
      suite: environment.DEB_SUITE || "",
      source_ref: required(environment, "SOURCE_REF"),
      source_commit: upstreamCommit,
      version: required(environment, "GLUSTER_VERSION"),
      package_version: required(environment, "PACKAGE_VERSION"),
      builder_image: builderImage,
      build_log: "build.log",
      smoke_stage: "pending",
    };
    await write(path.join(outputRoot, "result.json"), `${JSON.stringify(result, null, 2)}\n`);
    await writeManifest({ candidateDir: outputRoot, packageDir: outputRoot });
    const files = await listCandidateFiles({
      root: outputRoot,
      readdir: list,
      readFile: read,
    });
    const manifest = {
      request_id: requestId,
      lane: required(environment, "LANE"),
      source_commit: upstreamCommit,
      workflow_revision: workflowRevision,
      conductor_revision: conductorRevision,
      builder_image: builderImage,
      run_id: runId,
      attempt,
      files: files.map(({ name, sha256 }) => ({ name, sha256 })),
    };
    await write(path.join(outputRoot, "bundle.json"), `${JSON.stringify(manifest, null, 2)}\n`);
    return { outputRoot, builderName, manifest };
  } finally {
    if (created) await execute("docker", ["buildx", "rm", builderName]).catch(() => {});
  }
}
