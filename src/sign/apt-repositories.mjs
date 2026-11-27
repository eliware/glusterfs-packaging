import path from "node:path";
import { exists, env, run } from "../lib.mjs";
import { readdir } from "node:fs/promises";

export default async function signAptRepositories(
  root = process.argv[2] || env("DEB_ROOT", ""),
  dependencies = {},
) {
  const {
    readEnv = env,
    has = exists,
    list = readdir,
    execute = run,
    environment = process.env,
    log = console.log,
  } = dependencies;
  const key = readEnv("APT_SIGNING_KEY", readEnv("RPM_SIGNING_KEY", ""));
  if (!root) throw new Error("DEB_ROOT is required");
  if (!key) throw new Error("APT_SIGNING_KEY or RPM_SIGNING_KEY is required");
  const passphrase = readEnv(
    "APT_SIGNING_PASSPHRASE_FILE",
    readEnv("RPM_SIGNING_PASSPHRASE_FILE", ""),
  );
  const extra = passphrase
    ? ["--no-tty", "--pinentry-mode", "loopback", "--passphrase-file", passphrase]
    : ["--no-tty", "--pinentry-mode", "loopback"];
  const signingEnv = { ...environment };
  delete signingEnv.GPG_TTY;
  async function sign(directory) {
    const release = path.join(directory, "dists/stable/Release");
    if (!(await has(release))) return;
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
        path.join(directory, "dists/stable/InRelease"),
        release,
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
        path.join(directory, "dists/stable/Release.gpg"),
        release,
      ],
      { env: signingEnv },
    );
  }
  for (const distribution of await list(root)) {
    const distributionRoot = path.join(root, distribution);
    for (const suite of await list(distributionRoot)) {
      const suiteRoot = path.join(distributionRoot, suite);
      for (const architecture of await list(suiteRoot))
        await sign(path.join(suiteRoot, architecture, environment.RELEASE_VERSION || "11.2"));
    }
  }
  log("Signed Debian-family repository metadata");
}
