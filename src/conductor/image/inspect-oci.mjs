export default async function inspectOciImage({ image, authFile, expectedLabels, run }) {
  if (!image) throw new Error("OCI image reference is required");
  if (typeof run !== "function") throw new Error("Skopeo command runner is required");
  const args = ["inspect"];
  if (authFile) args.push("--authfile", authFile);
  args.push("--format", "{{.Digest}} {{.Os}}/{{.Architecture}}", image);
  const output = (await run("skopeo", args, { capture: true })).stdout.trim();
  const [digest, platform, extra] = output.split(/\s+/);
  if (extra || !/^sha256:[a-f0-9]{64}$/.test(digest || ""))
    throw new Error("OCI image inspection returned an invalid SHA256 digest");
  if (platform !== "linux/amd64") throw new Error("OCI image must use the linux/amd64 platform");
  const configArgs = ["inspect"];
  if (authFile) configArgs.push("--authfile", authFile);
  configArgs.push("--config", image);
  let config;
  try {
    config = JSON.parse((await run("skopeo", configArgs, { capture: true })).stdout);
  } catch (error) {
    throw new Error("OCI image config could not be inspected", { cause: error });
  }
  const labels = config?.config?.Labels || {};
  if (config?.os !== "linux" || config?.architecture !== "amd64")
    throw new Error("OCI image config must use the linux/amd64 platform");
  for (const [name, value] of Object.entries(expectedLabels || {}))
    if (labels[name] !== value) throw new Error(`OCI image label does not match: ${name}`);
  return { digest, platform, labels };
}
