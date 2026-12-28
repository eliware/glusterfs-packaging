import { createHash } from "node:crypto";
import createImageBuildArguments from "../src/conductor/image/buildkit/arguments.mjs";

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

export default function createImageBuildRecord({ lane, distribution, result, changes = {} }) {
  const buildArguments = createImageBuildArguments({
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
  const inputs = {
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
    build_arguments: buildArguments,
  };
  return {
    schema: 1,
    provider: "buildkit",
    request_id: result.request_id,
    lane: lane.id,
    attempt: result.attempt,
    platform: "linux/amd64",
    source_commit: result.source_commit,
    packaging_commit: result.packaging_commit,
    builder_digest: `sha256:${"d".repeat(64)}`,
    inputs,
    inputs_sha256: createHash("sha256")
      .update(JSON.stringify(canonicalize(inputs)))
      .digest("hex"),
    outputs: [{ path: "image.oci.tar", size: 10, sha256: "e".repeat(64) }],
    manifest_digest: result.digest,
    logs_sha256: "f".repeat(64),
    ...changes,
  };
}
