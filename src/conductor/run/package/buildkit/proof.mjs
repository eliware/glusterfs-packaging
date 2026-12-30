import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const hash = (value) => createHash("sha256").update(value).digest("hex");
const canonicalize = (value) =>
  Array.isArray(value)
    ? value.map(canonicalize)
    : value && typeof value === "object"
      ? Object.fromEntries(
          Object.entries(value)
            .sort(([left], [right]) => left.localeCompare(right))
            .map(([key, item]) => [key, canonicalize(item)]),
        )
      : value;

const parseBuildArguments = (argumentsList) => {
  if (!Array.isArray(argumentsList)) throw new Error("BuildKit proof requires build arguments");
  const entries = argumentsList.map((argument) => {
    if (typeof argument !== "string")
      throw new Error("BuildKit proof contains an invalid build argument");
    const separator = argument.indexOf("=");
    if (separator < 1) throw new Error("BuildKit proof contains an invalid build argument");
    return [argument.slice(0, separator), argument.slice(separator + 1)];
  });
  const args = Object.fromEntries(entries);
  if (Object.keys(args).length !== entries.length)
    throw new Error("BuildKit proof contains duplicate build arguments");
  return args;
};

export default function createPackageBuildProof({
  requestId,
  attempt,
  lane,
  conductorRevision,
  builderImage,
  nodeRuntimeDigest,
  buildArgs,
  platform = "linux/amd64",
  job,
  files,
  log,
}) {
  const args = parseBuildArguments(buildArgs);
  const builderDigest = builderImage.match(/@sha256:[a-f0-9]{64}$/)?.[0].slice(1);
  if (!builderDigest) throw new Error("package builder image has no immutable digest");
  if (!/^sha256:[a-f0-9]{64}$/.test(nodeRuntimeDigest || ""))
    throw new Error("package Node runtime has no immutable digest");
  const inputs = {
    format: lane.format,
    channel: lane.channel,
    source_ref: lane.sourceRef,
    source_commit: lane.sourceCommit,
    gluster_version: lane.version,
    package_version: lane.packageVersion,
    distribution: lane.distribution,
    suite: lane.suite || "",
  };
  inputs.platform = platform;
  inputs.build_args = args;
  inputs.build_arguments = buildArgs;
  inputs.base_digests = {
    package_builder: builderDigest,
    node_runtime: nodeRuntimeDigest,
  };
  if (job) {
    assert.match(job.run_id, /^\d+$/);
    assert.match(job.job_uid, /^[a-z0-9-]+$/);
    assert.match(job.pod_uid, /^[a-z0-9-]+$/);
    assert.match(job.bundle_sha256, /^[a-f0-9]{64}$/);
    inputs.job = job;
  }
  const orderedInputs = canonicalize(inputs);
  const inputBytes = Buffer.from(JSON.stringify(orderedInputs), "utf8");
  return {
    schema: 1,
    provider: job ? "kubernetes" : "buildkit",
    request_id: requestId,
    lane: lane.id,
    attempt,
    platform,
    source_commit: lane.sourceCommit,
    packaging_commit: conductorRevision,
    builder_digest: builderDigest,
    inputs,
    inputs_sha256: hash(inputBytes),
    outputs: files.map(({ name, data, sha256 }) => ({ path: name, size: data.length, sha256 })),
    logs_sha256: hash(log),
  };
}
