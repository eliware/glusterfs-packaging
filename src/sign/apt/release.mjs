import path from "node:path";
import aptSigningConfig from "./signing-config.mjs";

export default async function signAptRelease({
  releaseFile,
  suite,
  repository,
  readEnv,
  execute,
  environment = process.env,
}) {
  const signing = aptSigningConfig({ readEnv, environment });
  if (!signing) return;
  const { key, extra, environment: signingEnv } = signing;
  const location = (name) => path.join(repository, "dists", suite, name);
  await execute(
    "gpg",
    [
      "--batch",
      "--yes",
      ...extra,
      "--clearsign",
      "--local-user",
      key,
      "--output",
      location("InRelease"),
      releaseFile,
    ],
    { env: signingEnv },
  );
  await execute(
    "gpg",
    [
      "--batch",
      "--yes",
      ...extra,
      "--armor",
      "--detach-sign",
      "--local-user",
      key,
      "--output",
      location("Release.gpg"),
      releaseFile,
    ],
    { env: signingEnv },
  );
}
