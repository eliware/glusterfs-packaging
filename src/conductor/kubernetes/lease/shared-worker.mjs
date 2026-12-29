const exclusionAnnotation = "eliware.io/build-worker-exclusion";
const maximumUpdates = 3;

export default async function updateSharedWorkerLease({
  request,
  endpoint,
  name,
  identity,
  update,
}) {
  for (let attempt = 1; attempt <= maximumUpdates; attempt += 1) {
    let current;
    try {
      current = await request(endpoint);
    } catch (error) {
      if (error.status === 404)
        throw new Error(`Shared BuildKit worker Lease ${name} is missing`, { cause: error });
      throw error;
    }
    if (current.metadata?.annotations?.[exclusionAnnotation])
      throw new Error(
        `Kubernetes Lease ${name} excludes a worker after uncertain termination: ${current.metadata.annotations[exclusionAnnotation]}`,
      );
    if (current.spec?.holderIdentity !== identity)
      throw new Error(`Kubernetes Lease ${name} changed owners`);
    const replacement = update(current);
    try {
      return await request(endpoint, {
        method: "PUT",
        body: {
          ...current,
          ...replacement,
          metadata: {
            ...current.metadata,
            ...replacement.metadata,
            resourceVersion: current.metadata.resourceVersion,
          },
        },
      });
    } catch (error) {
      if (error.status !== 409 || attempt === maximumUpdates) throw error;
    }
  }
}
