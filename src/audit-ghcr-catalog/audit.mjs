import readGhcrImages from "./inputs/ghcr.mjs";
import auditConfig from "./config.mjs";
import { default as run } from "../lib/run.mjs";
import readCatalogImages from "./inputs/catalog.mjs";
import findOrphanImages from "./orphans.mjs";
export default async function auditCatalog(options = {}) {
  const { catalogFile, owner, packages } = auditConfig(options);
  const { readFileImpl, runImpl = run } = options;
  const catalogImages = await readCatalogImages({ catalogFile, readFileImpl });
  const ghcrImages = await readGhcrImages({ packages, owner, runImpl });
  const orphans = findOrphanImages(ghcrImages, catalogImages);
  return { catalogImages, ghcrImages, orphans };
}
