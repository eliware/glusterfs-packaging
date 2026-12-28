import createPackageRecord from "./package/provenance-record.mjs";
import readPackageValidation from "./package/validation.mjs";
import path from "node:path";

export default async function writePackageProvenance({
  lane,
  candidate,
  result,
  validationFile,
  smoke2,
  runId,
  repoRoot,
  run,
  readFile,
  writeFile,
  log,
  packageRepositoryUrl,
}) {
  const validation = await readPackageValidation({ validationFile, readFile });
  const packageRepository = packageRepositoryUrl(
    lane,
    lane.channel === "preview" ? `${lane.id}-${lane.version}` : "stable",
  );
  const record = await createPackageRecord({
    lane,
    result,
    runId,
    repoRoot,
    run,
    packageRepository,
    validation,
    smoke2,
  });
  await writeFile(
    path.join(candidate, ".provenance-record.json"),
    `${JSON.stringify(record, null, 2)}\n`,
  );
  log(`${lane.id}: package provenance record prepared`);
}
