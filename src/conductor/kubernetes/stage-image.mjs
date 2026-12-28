import run from "../../lib/run.mjs";

export default async function stageImage(
  { image, repoDir, requestId, environment },
  execute = run,
) {
  if (repoDir) {
    const output = await execute(
      "skopeo",
      ["inspect", "--format", "{{.Name}}@{{.Digest}}", "docker://" + image],
      { capture: true },
    );
    return output.stdout.trim();
  }
  const repository = environment.CONDUCTOR_SMOKE_REGISTRY_REPOSITORY;
  if (
    !repository ||
    !/^[a-z0-9.-]+(:[0-9]+)?\/[a-z0-9._/-]+$/.test(repository) ||
    repository.startsWith("ghcr.io/")
  )
    throw new Error("Set CONDUCTOR_SMOKE_REGISTRY_REPOSITORY to a private staging repository.");
  const reference = repository + ":" + requestId;
  await execute("docker", ["tag", image, reference]);
  try {
    await execute("docker", ["push", reference], { capture: true });
    const result = await execute(
      "docker",
      ["image", "inspect", "--format", "{{json .RepoDigests}}", reference],
      { capture: true },
    );
    const digest = JSON.parse(result.stdout).find((value) =>
      value.startsWith(repository + "@sha256:"),
    );
    if (!digest) throw new Error("Missing staging digest");
    return digest;
  } finally {
    await execute("docker", ["image", "rm", reference]);
  }
}
