export default function createKubernetesClient({
  apiRoot,
  token,
  fetchObject = fetch,
  requestTimeoutMs = 30_000,
}) {
  if (!apiRoot) throw new Error("CONDUCTOR_KUBERNETES_API is required");
  if (!token) throw new Error("Kubernetes service account token is required");
  let serverTime;
  let receivedAt;
  const request = async function request(path, { method = "GET", body, signal } = {}) {
    const timeoutSignal = AbortSignal.timeout(requestTimeoutMs);
    const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
    const response = await fetchObject(`${apiRoot}${path}`, {
      method,
      signal: requestSignal,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...(body
          ? {
              "Content-Type":
                method === "PATCH" ? "application/merge-patch+json" : "application/json",
            }
          : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const responseDate = Date.parse(response.headers?.get?.("date") || "");
    if (Number.isFinite(responseDate)) {
      serverTime = responseDate;
      receivedAt = performance.now();
    }
    if (!response.ok) {
      const error = new Error(`Kubernetes API request failed with HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
    if (response.status === 204) return null;
    const contentType = response.headers?.get?.("content-type") || "application/json";
    return contentType.includes("json") ? response.json() : response.text();
  };
  request.serverNow = () =>
    Number.isFinite(serverTime) && Number.isFinite(receivedAt)
      ? serverTime + performance.now() - receivedAt
      : undefined;
  return request;
}
