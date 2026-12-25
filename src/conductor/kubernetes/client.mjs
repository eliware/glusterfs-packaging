export default function createKubernetesClient({ apiRoot, token, fetchObject = fetch }) {
  if (!apiRoot) throw new Error("CONDUCTOR_KUBERNETES_API is required");
  if (!token) throw new Error("Kubernetes service account token is required");
  return async function request(path, { method = "GET", body, signal } = {}) {
    const response = await fetchObject(`${apiRoot}${path}`, {
      method,
      signal,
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
    if (!response.ok) {
      const error = new Error(`Kubernetes API request failed with HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
    if (response.status === 204) return null;
    const contentType = response.headers?.get?.("content-type") || "application/json";
    return contentType.includes("json") ? response.json() : response.text();
  };
}
