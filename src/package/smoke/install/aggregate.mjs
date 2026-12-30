import createRpmSmokeValidation from "./validation.mjs";
export default async function aggregateSmoke({
  targets,
  runTarget,
  writeValidation,
  resultFile,
  conductorRunId,
  log,
}) {
  const results = await Promise.all(targets.map(runTarget));
  await writeValidation({
    resultFile,
    record: createRpmSmokeValidation({ conductorRunId, results }),
  });
  const baseline = results.find((result) => result.id === "centos-stream-10");
  const coreFailures = results.filter((result) => result.package_core?.status !== "passed");
  if (coreFailures.length > 0 || (targets.length > 1 && !baseline))
    throw new Error("one or more EL10 package core smoke tests failed");
  log(
    `${results.length} EL10 distribution package smoke tests completed; ${coreFailures.length} core failure(s)`,
  );
}
