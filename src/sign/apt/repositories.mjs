import path from "node:path";
import { exists, env, run } from "../../lib.mjs";
import { readdir } from "node:fs/promises";
import signAptRelease from "./release.mjs";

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
  if (!root) throw new Error("DEB_ROOT is required");
  const key = readEnv("APT_SIGNING_KEY", readEnv("RPM_SIGNING_KEY", ""));
  if (!key) throw new Error("APT_SIGNING_KEY or RPM_SIGNING_KEY is required");
  async function sign(directory) {
    const release = path.join(directory, "dists/stable/Release");
    if (!(await has(release))) return;
    await signAptRelease({
      releaseFile: release,
      suite: "stable",
      repository: directory,
      readEnv,
      execute,
      environment,
    });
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
