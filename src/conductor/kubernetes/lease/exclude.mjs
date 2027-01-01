const annotation = "eliware.io/build-worker-exclusion";

export default async function excludeKubernetesLease({
  request,
  endpoint,
  name,
  identity,
  reason,
  stopRenewal,
  now = Date.now,
}) {
  if (typeof reason !== "string" || !reason.trim() || reason.length > 256)
    throw new Error("Kubernetes worker exclusion requires a short reason");
  stopRenewal();
  const marker = JSON.stringify({
    holder_identity: identity,
    reason: reason.trim(),
    marked_at: new Date(now()).toISOString(),
  });
  const current = await request(endpoint);
  await request(endpoint, {
    method: "PATCH",
    body: {
      metadata: {
        resourceVersion: current.metadata?.resourceVersion,
        annotations: { ...current.metadata?.annotations, [annotation]: marker },
      },
    },
  });
  return `Kubernetes worker ${name} excluded: ${reason.trim()}`;
}
