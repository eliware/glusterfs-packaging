import rebuildCatalog from "../src/rebuild-catalog.mjs";
import parseRebuildCatalogArguments from "../src/rebuild-catalog/arguments.mjs";

const { publishRoot, output, generation } = parseRebuildCatalogArguments();
if (publishRoot && output) {
  const catalog = await rebuildCatalog({
    root: publishRoot,
    output,
    generation,
  });
  console.log(
    `Rebuilt catalog: ${catalog.packages.length} packages, ${catalog.images.length} images`,
  );
}
