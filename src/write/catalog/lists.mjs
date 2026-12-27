import path from "node:path";
import readPublicationRecords from "./lists/records.mjs";
import selectCatalogRecords from "./lists/select.mjs";
import mergePackageRecords from "./lists/packages.mjs";
import mergeImageRecords from "./lists/images.mjs";
export default async function buildCatalogLists({ root, channel, record, readJson, readdir }) {
  const stableRecords = root
    ? await readPublicationRecords({
        directory: path.posix.join(root, "metadata/records/stable"),
        readJson,
        readdir,
      })
    : channel === "stable"
      ? [record]
      : [];
  const previewRecords = root
    ? await readPublicationRecords({
        directory: path.posix.join(root, "metadata/records/preview"),
        readJson,
        readdir,
      })
    : channel === "preview"
      ? [record]
      : [];
  const previousCatalog = root
    ? await readJson(path.posix.join(root, "metadata/catalog.json"))
    : null;
  const previousPackages = root
    ? await readJson(path.posix.join(root, "metadata/packages.json"))
    : null;
  const { stable, previews } = selectCatalogRecords({ stableRecords, previewRecords });
  const packages = mergePackageRecords({
    previousPackages: previousPackages?.packages || [],
    stableRecords,
    previewRecords,
  });
  const images = mergeImageRecords({
    previousImages: previousCatalog?.images || [],
    stableRecords,
    previewRecords,
  });
  return { stable, previews, packages, images };
}
