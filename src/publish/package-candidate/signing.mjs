import path from "node:path";

export default async function signPackageCandidateRepositories({
  candidateRoot,
  rpmDir,
  signed,
  root,
  environment,
  executeInteractive,
  diagnostic,
}) {
  if (signed) return;

  await diagnostic(`signing RPM repository ${rpmDir}`);
  await executeInteractive(
    "node",
    [path.join(root, "bin/sign-repository.mjs"), rpmDir, path.join(candidateRoot, "rpm-stable")],
    { env: environment },
  );
  await diagnostic(`RPM repository signing complete ${path.join(candidateRoot, "rpm-stable")}`);
}
