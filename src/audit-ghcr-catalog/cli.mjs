import auditCatalog from "./audit.mjs";
import formatGhcrCatalogAuditReport from "./report.mjs";
export default async function runCli() {
  const result = await auditCatalog();
  console.log(formatGhcrCatalogAuditReport(result));
  return result.orphans.length ? 1 : 0;
}
