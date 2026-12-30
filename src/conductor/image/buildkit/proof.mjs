import { redactText } from "@eliware/common/redact";
import { createHash } from "node:crypto";
import sanitizeBuildLog from "../../run/package/buildkit/sanitize-log.mjs";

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

async function hashFile(file, openFile) {
  const digest = createHash("sha256");
  let size = 0;
  for await (const chunk of openFile(file)) {
    size += chunk.length;
    digest.update(chunk);
  }
  return { size, sha256: digest.digest("hex") };
}

export default async function createImageBuildProof({
  requestId,
  attempt,
  lane,
  distribution,
  fields,
  builderDigest,
  buildArgs,
  output,
  logFile,
  manifestDigest,
  read,
  write,
  openFile,
}) {
  if (!/^\d+$/.test(requestId || "")) throw new Error("image build request ID must be decimal");
  if (!Number.isSafeInteger(attempt) || attempt < 1)
    throw new Error("image build attempt must be a positive integer");
  if (!/^sha256:[a-f0-9]{64}$/.test(builderDigest || ""))
    throw new Error("image BuildKit builder must use a verified SHA256 digest");
  if (!/^sha256:[a-f0-9]{64}$/.test(manifestDigest || ""))
    throw new Error("image BuildKit export must have a verified SHA256 manifest digest");
  const outputFile = await hashFile(output, openFile);
  const safeLog = redactText(sanitizeBuildLog(await read(logFile)));
  await write(logFile, safeLog);
  const inputs = canonicalize({
    format: lane.format,
    distribution,
    version: fields.version,
    image_tag: fields.image_tag,
    base_image: fields.base_image,
    base_image_digest: fields.base_image_digest,
    package_candidate: fields.package_candidate,
    package_provenance: fields.package_provenance,
    repository_url: fields.rpm_repo_url || fields.deb_repo_url,
    repository_metadata_sha256: fields.rpm_metadata_sha256 || "",
    build_arguments: buildArgs,
  });
  return {
    schema: 1,
    provider: "buildkit",
    request_id: requestId,
    lane: lane.id,
    attempt,
    platform: "linux/amd64",
    source_commit: fields.source_commit,
    packaging_commit: fields.packaging_commit,
    builder_digest: builderDigest,
    inputs,
    inputs_sha256: hash(Buffer.from(JSON.stringify(inputs), "utf8")),
    outputs: [{ path: "image.oci.tar", ...outputFile }],
    manifest_digest: manifestDigest,
    logs_sha256: hash(safeLog),
  };
}
