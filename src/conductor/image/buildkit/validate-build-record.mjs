import { createHash } from "node:crypto";
import createImageBuildArguments from "./arguments.mjs";

const sha = (value) => /^[a-f0-9]{64}$/.test(value);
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
const buildKeys = [
  "schema",
  "provider",
  "request_id",
  "lane",
  "attempt",
  "platform",
  "source_commit",
  "packaging_commit",
  "builder_digest",
  "inputs",
  "inputs_sha256",
  "outputs",
  "manifest_digest",
  "logs_sha256",
];

export default function validateImageBuildRecord({
  build,
  lane,
  distribution,
  result,
  packagingCommit,
}) {
  const expectedBuildArguments = createImageBuildArguments({
    lane,
    distribution,
    fields: {
      version: result.version,
      image_tag: result.image,
      base_image: result.base_image,
      base_image_digest: result.base_image_digest,
      package_candidate: result.package_candidate,
      package_provenance: result.package_provenance,
      source_ref: result.source_ref,
      source_commit: result.source_commit,
      packaging_commit: result.packaging_commit,
      rpm_repo_url: result.rpm_repo_url,
      rpm_metadata_sha256: result.rpm_metadata_sha256,
      deb_repo_url: result.deb_repo_url,
    },
  });
  const expectedInputs = {
    format: lane.format,
    distribution,
    version: result.version,
    image_tag: result.image,
    base_image: result.base_image,
    base_image_digest: result.base_image_digest,
    package_candidate: result.package_candidate,
    package_provenance: result.package_provenance,
    repository_url: result.rpm_repo_url || result.deb_repo_url,
    repository_metadata_sha256: result.rpm_metadata_sha256 || "",
    build_arguments: expectedBuildArguments,
  };
  const inputHash = build?.inputs
    ? createHash("sha256")
        .update(JSON.stringify(canonicalize(build.inputs)))
        .digest("hex")
    : "";
  const output = build?.outputs?.[0];
  if (
    !build ||
    Object.keys(build).length !== buildKeys.length ||
    buildKeys.some((key) => !Object.hasOwn(build, key)) ||
    build.schema !== 1 ||
    build.provider !== "buildkit" ||
    !/^\d+$/.test(build.request_id || "") ||
    !Number.isSafeInteger(build.attempt) ||
    build.attempt < 1 ||
    build.platform !== "linux/amd64" ||
    !/^sha256:[a-f0-9]{64}$/.test(build.builder_digest) ||
    !/^[a-f0-9]{40}$/.test(build.packaging_commit) ||
    build.packaging_commit !== result.packaging_commit ||
    typeof packagingCommit !== "string" ||
    build.packaging_commit !== packagingCommit ||
    !Array.isArray(build.outputs) ||
    build.outputs.length !== 1 ||
    output?.path !== "image.oci.tar" ||
    Object.keys(output).length !== 3 ||
    !Number.isSafeInteger(output?.size) ||
    output.size < 1 ||
    !sha(output?.sha256) ||
    !sha(build.logs_sha256) ||
    !sha(build.inputs_sha256) ||
    build.inputs_sha256 !== inputHash ||
    typeof lane.id !== "string" ||
    lane.id.trim() === "" ||
    typeof lane.format !== "string" ||
    !/^[a-f0-9]{40}$/i.test(lane.sourceCommit || "") ||
    result.source_commit !== lane.sourceCommit ||
    typeof distribution !== "string" ||
    distribution.trim() === "" ||
    typeof result.image !== "string" ||
    result.image.trim() === "" ||
    !/^sha256:[a-f0-9]{64}$/.test(result.digest || "") ||
    typeof result.version !== "string" ||
    result.version.trim() === "" ||
    typeof result.package_candidate !== "string" ||
    typeof result.package_provenance !== "string" ||
    typeof result.base_image !== "string" ||
    typeof result.base_image_digest !== "string" ||
    build.request_id !== result.request_id ||
    build.attempt !== result.attempt ||
    build.lane !== lane.id ||
    build.source_commit !== lane.sourceCommit ||
    build.manifest_digest !== result.digest ||
    !build.inputs ||
    Object.entries(expectedInputs).some(
      ([key, value]) =>
        JSON.stringify(canonicalize(build.inputs[key])) !== JSON.stringify(canonicalize(value)),
    ) ||
    Object.keys(build.inputs).length !== Object.keys(expectedInputs).length
  )
    throw new Error(
      `${lane.id}/${distribution}: image BuildKit record does not match its candidate`,
    );
  return build;
}
