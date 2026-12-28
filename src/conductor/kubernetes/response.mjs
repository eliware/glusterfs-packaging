export default async function readKubernetesResponse(response) {
  if (!response.ok) {
    const error = new Error(`Kubernetes API request failed with HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  if (response.status === 204) return null;
  const contentType = response.headers?.get?.("content-type") || "application/json";
  return contentType.includes("json") ? response.json() : response.text();
}
