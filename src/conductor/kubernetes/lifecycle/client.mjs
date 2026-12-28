export default async function createLifecycleClient({ environment, read, client }) {
  const token = await read(
    environment.CONDUCTOR_KUBERNETES_TOKEN_FILE ||
      "/var/run/secrets/kubernetes.io/serviceaccount/token",
    "utf8",
  );
  return client({
    apiRoot: environment.CONDUCTOR_KUBERNETES_API || "https://kubernetes.default.svc:443",
    token: token.trim(),
  });
}
