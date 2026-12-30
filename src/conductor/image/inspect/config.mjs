export default function configLabels(stdout, expectedLabels) {
  let config;
  try {
    config = JSON.parse(stdout);
  } catch {
    throw new Error("OCI image config could not be inspected");
  }
  const labels = config?.config?.Labels || {};
  if (config?.os !== "linux" || config?.architecture !== "amd64")
    throw new Error("OCI image config must use the linux/amd64 platform");
  for (const [name, value] of Object.entries(expectedLabels || {}))
    if (labels[name] !== value) throw new Error(`OCI image label does not match: ${name}`);
  return labels;
}
