import path from "node:path";

export default function resolveProvenancePath(value, { directory, treeRoot }) {
  if (!value || path.isAbsolute(value) || value.includes("\\"))
    throw new Error(`invalid provenance path: ${value}`);
  const normalized = path.posix.normalize(value);
  if (normalized === "." || normalized.startsWith("../") || normalized.includes("/../"))
    throw new Error(`invalid provenance path: ${value}`);
  const fileRoot = normalized.startsWith("assets/") ? directory : treeRoot;
  const filePath = path.resolve(fileRoot, normalized);
  const relativeToRoot = path.relative(path.resolve(fileRoot), filePath);
  if (relativeToRoot.startsWith("..") || path.isAbsolute(relativeToRoot))
    throw new Error(`provenance path escapes root: ${value}`);
  return { relativePath: normalized, filePath };
}
