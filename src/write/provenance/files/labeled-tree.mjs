import collectTreeRootFiles from "./tree-root.mjs";

export default async function collectLabeledTreeFiles({ directory, prefix, readDir }) {
  const files = await collectTreeRootFiles({ directory, readDir });
  return files.map(({ label, file }) => ({ label: `${prefix}/${label}`, file }));
}
