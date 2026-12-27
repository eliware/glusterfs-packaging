export default async function readSmokeJobLogs({ request, namespace, name, signal }) {
  const selector = encodeURIComponent(`job-name=${name}`);
  const namespacePath = encodeURIComponent(namespace);
  const pods = await request(`/api/v1/namespaces/${namespacePath}/pods?labelSelector=${selector}`, {
    signal,
  });
  const pod = pods.items?.[0];
  if (!pod?.metadata?.name) return "smoke Job has no pod log";
  return request(
    `/api/v1/namespaces/${namespacePath}/pods/${encodeURIComponent(pod.metadata.name)}/log?container=smoke`,
    { signal },
  );
}
