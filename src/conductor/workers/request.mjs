const required = (value, name) => {
  if (typeof value !== "string" || !value.trim())
    throw new Error(`${name} is required for Kubernetes worker Leases`);
  return value.trim();
};

export default async function createBuildWorkerRequest({
  environment,
  readFile,
  createKubernetesClient,
}) {
  const host = environment.KUBERNETES_SERVICE_HOST || "";
  const port = environment.KUBERNETES_SERVICE_PORT_HTTPS || "443";
  const apiRoot = required(
    environment.CONDUCTOR_KUBERNETES_API || (host ? `https://${host}:${port}` : ""),
    "CONDUCTOR_KUBERNETES_API",
  );
  let parsed;
  try {
    parsed = new URL(apiRoot);
  } catch {
    throw new Error("CONDUCTOR_KUBERNETES_API must be an HTTPS URL");
  }
  if (
    parsed.protocol !== "https:" ||
    parsed.username ||
    parsed.password ||
    parsed.hash ||
    parsed.search ||
    (parsed.pathname && parsed.pathname !== "/")
  )
    throw new Error(
      "CONDUCTOR_KUBERNETES_API must be an HTTPS origin without credentials or a path",
    );
  const tokenFile =
    environment.CONDUCTOR_KUBERNETES_TOKEN_FILE ||
    "/var/run/secrets/kubernetes.io/serviceaccount/token";
  const token = required((await readFile(tokenFile, "utf8")).trim(), "Kubernetes service token");
  return createKubernetesClient({ apiRoot: parsed.origin, token });
}
