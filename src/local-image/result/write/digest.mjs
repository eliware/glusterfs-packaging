export default async function findPublishedImageDigest({ runtime, image, run, required }) {
  const output = (
    await run(
      runtime,
      ["image", "inspect", "--format", "{{range .RepoDigests}}{{println .}}{{end}}", image],
      { capture: true },
    )
  ).stdout;
  const digest = output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => {
      const reference = image.split("@", 1)[0];
      const slash = reference.lastIndexOf("/");
      const colon = reference.lastIndexOf(":");
      const repository = colon > slash ? reference.slice(0, colon) : reference;
      return line.startsWith(`${repository}@sha256:`);
    })
    ?.split("@")[1];
  if (required && !digest) throw new Error(`no published digest found for ${image}`);
  return digest;
}
