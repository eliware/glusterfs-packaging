import path from "node:path";

const safeRelative = (value) =>
  value &&
  !path.posix.isAbsolute(value) &&
  value.split("/").every((part) => part && part !== "." && part !== ".." && !part.includes("\\"));

export default function validateSmokeJobInput({
  requestId,
  attempt,
  candidateRelative,
  resultRelative,
  workspacePvcSubPath,
  resultPvcSubPath,
  image,
  fuseDeviceName,
  nodeSelector,
}) {
  for (const [label, value] of Object.entries({
    workspacePvcSubPath,
    resultPvcSubPath,
    candidateRelative,
    resultRelative,
  }))
    if (!safeRelative(value)) throw new Error(`${label} must be a safe relative path`);
  if (
    !/^\d+$/.test(requestId || "") &&
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requestId || "")
  )
    throw new Error("smoke request ID must be a decimal string or a legacy UUID");
  if (!Number.isSafeInteger(Number(attempt)) || Number(attempt) < 1)
    throw new Error("smoke attempt must be a positive integer");
  if (
    !/^[a-z0-9](?:[-a-z0-9.]*[a-z0-9])?\/[a-z0-9](?:[-a-z0-9.]*[a-z0-9])?$/.test(
      fuseDeviceName || "",
    )
  )
    throw new Error("smoke FUSE device must use the domain/resource format");
  if (!/^[^\s]+@sha256:[a-f0-9]{64}$/.test(image))
    throw new Error("smoke image must use an immutable SHA256 digest");
  const candidatePath = path.posix.join(workspacePvcSubPath, candidateRelative);
  const resultPath = path.posix.join(resultPvcSubPath, resultRelative);
  const overlaps =
    candidatePath === resultPath ||
    candidatePath.startsWith(`${resultPath}/`) ||
    resultPath.startsWith(`${candidatePath}/`);
  if (overlaps) throw new Error("smoke candidate and result paths must not overlap");
  if (!nodeSelector || Object.keys(nodeSelector).length === 0)
    throw new Error("smoke Jobs require a disposable worker node selector");
}
