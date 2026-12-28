export default async function releaseKubernetesLease({
  request,
  endpoint,
  identity,
  controller,
  stopRenewal,
}) {
  stopRenewal();
  if (controller.signal.aborted) return;
  try {
    const current = await request(endpoint);
    if (current.spec?.holderIdentity !== identity) return;
    if (current.metadata?.annotations?.["eliware.io/build-worker-exclusion"]) return;
    await request(endpoint, {
      method: "DELETE",
      body: {
        apiVersion: "v1",
        kind: "DeleteOptions",
        preconditions: {
          resourceVersion: current.metadata.resourceVersion,
          uid: current.metadata.uid,
        },
      },
    });
  } catch (error) {
    if (error.status !== 404) throw error;
  }
}
