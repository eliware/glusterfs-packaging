const SHA256_DIGEST = /^sha256:[a-f0-9]{64}$/i;
import assertFloatingBaseImageReferences from "./assert-floating.mjs";
export default async function resolveBaseImageDigests(
  baseImages,
  { run, retryUpstream, dockerAuthFile, isDockerHubReference },
) {
  assertFloatingBaseImageReferences(baseImages);
  const digests = {};
  for (const [name, reference] of Object.entries(baseImages)) {
    digests[name] = await retryUpstream(`Base image ${name} (${reference})`, async () => {
      try {
        const inspectArgs = ["inspect"];
        const authFile = dockerAuthFile();
        if (isDockerHubReference(reference) && authFile) inspectArgs.push("--authfile", authFile);
        inspectArgs.push("--format", "{{.Digest}}", `docker://${reference}`);
        const digest = (
          await run("skopeo", inspectArgs, { capture: true, timeout: 30000 })
        ).stdout.trim();
        if (SHA256_DIGEST.test(digest)) return digest;
      } catch {}
      const manifest = JSON.parse(
        (
          await run(
            "docker",
            ["buildx", "imagetools", "inspect", "--format", "{{json .Manifest}}", reference],
            { capture: true, timeout: 30000 },
          )
        ).stdout,
      );
      if (SHA256_DIGEST.test(manifest.digest)) return manifest.digest;
      throw new Error(`registry returned no image digest for ${reference}`);
    }).catch((error) => {
      throw new Error(`could not resolve current base-image tag: ${reference}`, { cause: error });
    });
  }
  return digests;
}
