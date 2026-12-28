export default async function acquireConductorLease({
  env,
  readFile,
  createKubernetesClient,
  acquireKubernetesLease,
  createReservationId,
  controller,
}) {
  const host = env("KUBERNETES_SERVICE_HOST", "");
  if (!host) return null;
  const tokenFile = env(
    "CONDUCTOR_KUBERNETES_TOKEN_FILE",
    "/var/run/secrets/kubernetes.io/serviceaccount/token",
  );
  const token = (await readFile(tokenFile, "utf8")).trim();
  const apiRoot = env(
    "CONDUCTOR_KUBERNETES_API",
    `https://${host}:${env("KUBERNETES_SERVICE_PORT_HTTPS", "443")}`,
  );
  const request = createKubernetesClient({ apiRoot, token });
  const identity = createReservationId();
  if (!/^\d+$/.test(identity))
    throw new Error("conductor Lease holder identity must be a decimal Snowflake string");
  return acquireKubernetesLease({
    request,
    namespace: env("CONDUCTOR_KUBERNETES_NAMESPACE", "default"),
    name: env("CONDUCTOR_KUBERNETES_LEASE_NAME", "gluster-packaging-conductor"),
    identity,
    durationSeconds: Number(env("CONDUCTOR_KUBERNETES_LEASE_SECONDS", "90")),
    renewEveryMs: Number(env("CONDUCTOR_KUBERNETES_RENEW_MS", "30000")),
    controller,
  });
}
