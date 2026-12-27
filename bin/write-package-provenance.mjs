import writePackageProvenance from "../src/write/package-provenance.mjs";
import parseProvenanceArguments from "../src/provenance/arguments.mjs";

const { options, assets } = parseProvenanceArguments();

await writePackageProvenance({
  outputDir: options.get("output-dir"),
  packageRoot: options.get("package-root"),
  recordFile: options.get("record-json"),
  format: options.get("format"),
  assets,
});
