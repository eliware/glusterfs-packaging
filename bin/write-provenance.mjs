import writeProvenance from "../src/write/provenance.mjs";

const options = new Map();
const assets = [];
const trees = [];
const treeRoots = [];
for (let index = 2; index < process.argv.length; index += 1) {
  const option = process.argv[index];
  if (option === "--asset" || option === "--tree") {
    const pair = [process.argv[index + 1], process.argv[index + 2]];
    (option === "--asset" ? assets : trees).push(pair);
    index += 2;
  } else if (option === "--tree-root") {
    treeRoots.push(process.argv[++index]);
  } else if (option.startsWith("--")) {
    options.set(option.slice(2), process.argv[++index]);
  }
}

await writeProvenance({
  outputDir: options.get("output-dir"),
  recordFile: options.get("record-json"),
  assets,
  trees,
  treeRoots: treeRoots.filter(Boolean),
});
