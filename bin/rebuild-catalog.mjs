import rebuildCatalog from "../src/rebuild-catalog.mjs";

const args = new Map();
for (let index = 2; index < process.argv.length; index += 1) {
  if (process.argv[index].startsWith("--"))
    args.set(process.argv[index].slice(2), process.argv[index + 1]);
}
if (args.get("publish-root") && args.get("output")) {
  const catalog = await rebuildCatalog({
    root: args.get("publish-root"),
    output: args.get("output"),
    generation: args.get("generation") || null,
  });
  console.log(
    `Rebuilt catalog: ${catalog.packages.length} packages, ${catalog.images.length} images`,
  );
}
