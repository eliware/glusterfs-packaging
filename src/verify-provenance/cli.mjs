export default function parseVerifyProvenanceArguments({
  directory,
  argv = process.argv,
  treeRoot,
} = {}) {
  const resolvedDirectory = directory || argv[2];
  if (!resolvedDirectory) throw new Error("usage: verify-provenance.mjs PROVENANCE_DIR");
  if (treeRoot) return { directory: resolvedDirectory, treeRoot };
  const index = argv.indexOf("--tree-root");
  return {
    directory: resolvedDirectory,
    treeRoot: index >= 0 && argv[index + 1] ? argv[index + 1] : resolvedDirectory,
  };
}
