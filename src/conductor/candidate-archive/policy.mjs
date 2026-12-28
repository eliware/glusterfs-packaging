import path from "node:path";

export default function validateCandidateArchiveEntry({
  name,
  type,
  data,
  size = data?.length || 0,
  totalBytes = 0,
  maximumBytes,
  scope,
}) {
  const safeName =
    Boolean(name) &&
    !name.startsWith("/") &&
    !name.includes("\\") &&
    name.split("/").every((part) => part && part !== "." && part !== "..");
  if (!safeName)
    throw new Error(
      scope === "output"
        ? `candidate contains an unsafe path: ${name}`
        : "candidate bundle contains an unsafe path",
    );
  if (type === "link")
    throw new Error(`candidate contains a symbolic link: ${path.posix.basename(name)}`);
  if (type === "special")
    throw new Error(`candidate contains a special file: ${path.posix.basename(name)}`);
  if (scope === "bundle" && type !== "file")
    throw new Error("candidate bundle contains a link or special file");
  if (scope === "bundle" && !Buffer.isBuffer(data))
    throw new Error("candidate bundle entry has no file data");
  if (type === "file" && (!Number.isSafeInteger(size) || size < 0))
    throw new Error("candidate file has an invalid size");
  if (!Number.isSafeInteger(totalBytes) || totalBytes < 0)
    throw new Error("candidate output has an invalid total size");
  if (totalBytes + size > maximumBytes)
    throw new Error(
      scope === "output"
        ? "candidate output exceeds the 1 GiB size limit"
        : "candidate bundle exceeds the size limit",
    );
  return { normalizedPath: path.posix.normalize(name), nextTotalBytes: totalBytes + size };
}
