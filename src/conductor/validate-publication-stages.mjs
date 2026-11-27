export default async function validatePublicationStages({
  dryRun,
  skipPublication,
  rebuildCatalog,
  reconcileCatalog,
  validateFinalPublication,
  log,
  notifyFailure,
  runId,
}) {
  let failed = false;
  const stages = [
    {
      enabled: !dryRun && !skipPublication,
      action: rebuildCatalog,
      name: "catalog rebuild",
      title: "Catalog rebuild failed",
    },
    {
      enabled: !dryRun,
      action: reconcileCatalog,
      name: "catalog reconciliation",
      title: "Catalog reconciliation failed",
    },
    {
      enabled: !dryRun && !skipPublication,
      action: validateFinalPublication,
      name: "final publication validation",
      title: "Final publication validation failed",
    },
  ];
  for (const stage of stages) {
    if (!stage.enabled) continue;
    try {
      await stage.action();
    } catch (error) {
      log(`${stage.name} failed`, error.message);
      failed = true;
      await notifyFailure(stage.title, error, [{ name: "Run", value: runId }]);
      process.exitCode = 1;
    }
  }
  return failed;
}
