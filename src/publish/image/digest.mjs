export default async function readPushedImageDigest({ image, repository, runtime, execute }) {
  const output = await execute(
    runtime,
    ["image", "inspect", image, "--format", "{{range .RepoDigests}}{{println .}}{{end}}"],
    { capture: true },
  );
  const digest = output.stdout
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.startsWith(`${repository}@sha256:`))
    ?.split("@")[1];
  if (!digest) throw new Error(`could not determine pushed digest for ${image}`);
  return digest;
}
