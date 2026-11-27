import { fileURLToPath } from "node:url";
import auditCatalog from "../src/audit-ghcr-catalog/audit.mjs";
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { catalogImages, ghcrImages, orphans } = await auditCatalog();
  console.log(`Catalog images: ${catalogImages.size}`);
  console.log(`GHCR tagged images checked: ${ghcrImages.length}`);
  console.log(`Orphans: ${orphans.length ? orphans.length : "none"}`);
  for (const image of orphans.sort((left, right) => left.reference.localeCompare(right.reference)))
    console.log(`${image.reference}\t${image.createdAt}\t${image.digest}`);
  process.exitCode = orphans.length ? 1 : 0;
}
