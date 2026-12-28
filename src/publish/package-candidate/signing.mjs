import path from "node:path";

export default async function signPackageCandidateRepositories({
  candidateRoot,
  rpmDir,
  debRoot,
  hasRpm,
  hasDeb,
  signed,
  result,
  root,
  environment,
  readEnv,
  executeInteractive,
  diagnostic,
}) {
  if (signed) return;
  if (hasRpm) {
    await diagnostic(`signing RPM repository ${rpmDir}`);
    await executeInteractive(
      "node",
      [path.join(root, "bin/sign-repository.mjs"), rpmDir, path.join(candidateRoot, "rpm-stable")],
      { env: environment },
    );
    await diagnostic(`RPM repository signing complete ${path.join(candidateRoot, "rpm-stable")}`);
  }
  if (hasDeb) {
    await diagnostic(`signing APT repository ${debRoot}`);
    await executeInteractive("node", [path.join(root, "bin/sign-apt-repositories.mjs"), debRoot], {
      env: {
        ...environment,
        RELEASE_VERSION: result.version || readEnv("RELEASE_VERSION", "stable"),
      },
    });
    await diagnostic("APT repository signing complete");
  }
}
