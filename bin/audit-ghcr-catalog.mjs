import { fileURLToPath } from "node:url";
import auditCatalog from "../src/audit-ghcr-catalog/audit.mjs";
import formatGhcrCatalogAuditReport from "../src/audit-ghcr-catalog/report.mjs";
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = await auditCatalog();
  console.log(formatGhcrCatalogAuditReport(result));
  const { orphans } = result;
  process.exitCode = orphans.length ? 1 : 0;
}
