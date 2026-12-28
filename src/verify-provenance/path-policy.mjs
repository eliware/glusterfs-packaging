import path from "node:path";

export default function resolveProvenancePath(value, { directory, treeRoot }) {
  if (!value || path.isAbsolute(value) || value.includes("\\"))
    throw new Error(`invalid provenance path: ${value}`);
  if (value.split("/").some((part) => part === "." || part === ".."))
    throw new Error(`invalid provenance path: ${value}`);
  const normalized = path.posix.normalize(value);
  const fileRoot = normalized.startsWith("assets/") ? directory : treeRoot;
  const filePath = path.resolve(fileRoot, normalized);
  return { relativePath: normalized, filePath };
}
