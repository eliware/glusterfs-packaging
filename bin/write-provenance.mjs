import writeProvenance from "../src/write/provenance.mjs";
import parseProvenanceArguments from "../src/provenance/arguments.mjs";

const { options, assets, trees, treeRoots } = parseProvenanceArguments();

await writeProvenance({
  outputDir: options.get("output-dir"),
  recordFile: options.get("record-json"),
  assets,
  trees,
  treeRoots: treeRoots.filter(Boolean),
});
