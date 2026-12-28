#!/usr/bin/env node
import selectCatalogPackages from "./rebuild-catalog/packages.mjs";
import selectCatalogStable from "./rebuild-catalog/stable.mjs";

import path from "node:path";
import { mkdir } from "node:fs/promises";
import { default as readMetadata } from "./metadata/io/read.mjs";
import { default as writeMetadata } from "./metadata/io/write.mjs";
import writePackagesDocument from "./rebuild-catalog/packages-document.mjs";
import collectFailureTargets from "./rebuild-catalog/failures.mjs";
import collectCatalogRecords from "./rebuild-catalog/records.mjs";
import buildCatalogImages from "./rebuild-catalog/images.mjs";
export default async function rebuildCatalog({ root, output, generation = null }) {
  await mkdir(path.join(root, "metadata"), {
    recursive: true,
  });
  const stableRecords = await collectCatalogRecords(path.join(root, "metadata/records/stable"));
  const previewRecords = await collectCatalogRecords(path.join(root, "metadata/records/preview"));
  const { packages, stablePackages, previews } = selectCatalogPackages(
    stableRecords,
    previewRecords,
  );
  const previousCatalog = await readMetadata(path.join(root, "metadata/catalog.json"), {
    allowMissing: true,
  });
  const failedImages = await collectFailureTargets(path.join(root, "metadata/runs"));
  const images = buildCatalogImages([...stableRecords, ...previewRecords], failedImages);
  const { activeGeneration, stable } = await selectCatalogStable({
    stablePackages,
    generation,
    previousCatalog,
    root,
    readMetadata,
  });
  const catalog = {
    schema: 1,
    generated: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    active_generation: activeGeneration,
    stable,
    preview: {
      available: previews.length > 0,
      retention: 30,
      latest: previews[0] || null,
      items: previews,
    },
    packages,
    images,
  };
  await writePackagesDocument({ root, packages, write: writeMetadata });
  await writeMetadata(output, catalog, {
    atomic: true,
  });
  return catalog;
}
