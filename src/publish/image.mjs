import { default as env } from "../lib/env.mjs";
import { default as required } from "../lib/required.mjs";
import { default as run } from "../lib/run.mjs";
import { default as runInteractive } from "../lib/run-interactive.mjs";
import readImagePublicationCredentials from "./image/credentials.mjs";

export default async function publishImage(image = process.argv[2]) {
  image = required(image, "usage: publish-image.mjs IMAGE");
  const registry = env("GHCR_REGISTRY", "ghcr.io");
  const runtime = env("CONTAINER_RUNTIME", "docker");
  const separator = image.lastIndexOf(":");
  const repository = separator > image.lastIndexOf("/") ? image.slice(0, separator) : image;
  if (!image.startsWith(`${registry}/`))
    throw new Error(`image must be hosted at ${registry}: ${image}`);
  const { user, token } = await readImagePublicationCredentials({ env, run });
  await runInteractive(runtime, ["login", registry, "--username", user, "--password-stdin"], {
    input: token,
  });
  for (let attempt = 1; ; attempt += 1) {
    try {
      await runInteractive(runtime, ["push", image]);
      break;
    } catch (error) {
      if (attempt === 3) throw error;
      console.warn(`Image push failed for ${image}; retrying (${attempt}/3)`);
    }
  }
  const digest = (
    await run(
      runtime,
      ["image", "inspect", image, "--format", "{{range .RepoDigests}}{{println .}}{{end}}"],
      { capture: true },
    )
  ).stdout
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.startsWith(`${repository}@sha256:`))
    ?.split("@")[1];
  if (!digest) throw new Error(`could not determine pushed digest for ${image}`);
  console.log(digest);
}
