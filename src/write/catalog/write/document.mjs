import path from "node:path";

export default async function writeCatalogDocument({
  output,
  publicationGeneration,
  stable,
  previews,
  packages,
  images,
  mkdir,
  writeMetadata,
}) {
  await mkdir(path.dirname(output), { recursive: true });
  await writeMetadata(
    output,
    {
      schema: 1,
      generated: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      active_generation: publicationGeneration,
      stable: stable || {},
      preview: {
        available: previews.length > 0,
        retention: 30,
        latest: previews[0] || null,
        items: previews,
      },
      packages,
      images,
    },
    { atomic: true },
  );
}
