import writePackageProvenance from "../src/write/package-provenance.mjs";

const options = new Map();
const assets = [];
for (let index = 2; index < process.argv.length; index += 1) {
  if (process.argv[index] === "--asset") {
    assets.push([process.argv[index + 1], process.argv[index + 2]]);
    index += 2;
  } else if (process.argv[index].startsWith("--")) {
    options.set(process.argv[index].slice(2), process.argv[index + 1]);
    index += 1;
  }
}

await writePackageProvenance({
  outputDir: options.get("output-dir"),
  packageRoot: options.get("package-root"),
  recordFile: options.get("record-json"),
  format: options.get("format"),
  assets,
});
