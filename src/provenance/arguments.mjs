export default function parseProvenanceArguments(argv = process.argv.slice(2)) {
  const options = new Map();
  const assets = [];
  const trees = [];
  const treeRoots = [];
  for (let index = 0; index < argv.length; index += 1) {
    const option = argv[index];
    if (option === "--asset" || option === "--tree") {
      const pair = [argv[index + 1], argv[index + 2]];
      (option === "--asset" ? assets : trees).push(pair);
      index += 2;
    } else if (option === "--tree-root") {
      treeRoots.push(argv[++index]);
    } else if (option.startsWith("--")) {
      options.set(option.slice(2), argv[++index]);
    }
  }
  return { options, assets, trees, treeRoots };
}
