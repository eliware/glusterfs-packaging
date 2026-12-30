import manifest from "./inspect/manifest.mjs";
import configLabels from "./inspect/config.mjs";
export default async function inspectOciImage({ image, authFile, expectedLabels, run }) {
  if (!image) throw new Error("OCI image reference is required");
  if (typeof run !== "function") throw new Error("Skopeo command runner is required");
  const args = ["inspect"];
  if (authFile) args.push("--authfile", authFile);
  args.push("--format", "{{.Digest}} {{.Os}}/{{.Architecture}}", image);
  const output = (await run("skopeo", args, { capture: true })).stdout.trim();
  const { digest, platform } = manifest(output);
  const configArgs = ["inspect"];
  if (authFile) configArgs.push("--authfile", authFile);
  configArgs.push("--config", image);
  const { stdout } = await run("skopeo", configArgs, { capture: true });
  const labels = configLabels(stdout, expectedLabels);
  return { digest, platform, labels };
}
