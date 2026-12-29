import updateSharedWorkerLease from "./lease/shared-worker.mjs";

export default async function releaseKubernetesLease({
  request,
  endpoint,
  identity,
  controller,
  stopRenewal,
  sharedWorkerLease = false,
  name,
  timestamp,
}) {
  stopRenewal();
  if (controller.signal.aborted) return;
  try {
    const current = await request(endpoint);
    if (current.spec?.holderIdentity !== identity) return;
    if (current.metadata?.annotations?.["eliware.io/build-worker-exclusion"]) return;
    if (sharedWorkerLease) {
      await updateSharedWorkerLease({
        request,
        endpoint,
        name,
        identity,
        update: (lease) => ({
          spec: {
            ...lease.spec,
            holderIdentity: "",
            renewTime: timestamp(),
          },
        }),
      });
      return;
    }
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
