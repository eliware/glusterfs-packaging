export default async function createBuildWorkerRuntime({
  dryRun,
  environment,
  readFile,
  loadBuildWorkers,
  createBuildWorkerRequest,
  createKubernetesClient,
}) {
  const workers = await loadBuildWorkers({ environment, readFile });
  const request =
    !dryRun && workers.length
      ? await createBuildWorkerRequest({ environment, readFile, createKubernetesClient })
      : null;
  return { workers, request };
}
