export default async function createBuildWorkerRuntime({
  dryRun,
  environment,
  readFile,
  createBuildWorkerRequest,
  createKubernetesClient,
}) {
  const request = !dryRun
    ? await createBuildWorkerRequest({ environment, readFile, createKubernetesClient })
    : null;
  return { request };
}
