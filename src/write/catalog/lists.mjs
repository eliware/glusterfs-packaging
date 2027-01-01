import path from "node:path";
import readPublicationRecords from "./lists/records.mjs";
import selectCatalogRecords from "./lists/select.mjs";
import mergePackageRecords from "./lists/packages.mjs";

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

  const previousPackages = root
    ? await readJson(path.posix.join(root, "metadata/packages.json"))
    : null;
  const { stable, previews } = selectCatalogRecords({ stableRecords, previewRecords });
  const packages = mergePackageRecords({
    previousPackages: previousPackages?.packages || [],
    stableRecords,
    previewRecords,
  });

  return { stable, previews, packages };
}
