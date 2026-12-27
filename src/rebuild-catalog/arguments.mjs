export default function parseRebuildCatalogArguments(argv = process.argv.slice(2)) {
  const args = new Map();
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index].startsWith("--")) args.set(argv[index].slice(2), argv[index + 1]);
  }
  return {
    publishRoot: args.get("publish-root"),
    output: args.get("output"),
    generation: args.get("generation") || null,
  };
}
