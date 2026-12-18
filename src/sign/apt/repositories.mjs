import { default as exists } from "../../lib/exists.mjs";
import { default as env } from "../../lib/env.mjs";
import { default as run } from "../../lib/run.mjs";
import findAptReleaseFiles from "./release-files.mjs";
import signAptRelease from "./release.mjs";

export default async function signAptRepositories(
  root = process.argv[2] || env("DEB_ROOT", ""),
  dependencies = {},
) {
  const {
    readEnv = env,
    has = exists,
    list,
    execute = run,
    environment = process.env,
    log = console.log,
  } = dependencies;
  if (!root) throw new Error("DEB_ROOT is required");
  const key = readEnv("APT_SIGNING_KEY", readEnv("RPM_SIGNING_KEY", ""));
  if (!key) throw new Error("APT_SIGNING_KEY or RPM_SIGNING_KEY is required");
  const releaseFiles = await findAptReleaseFiles({
    root,
    releaseVersion: environment.RELEASE_VERSION || "11.2",
    has,
    list,
  });
  for (const release of releaseFiles) {
    await signAptRelease({
      releaseFile: release,
      suite: "stable",
      repository: release.slice(0, -"/dists/stable/Release".length),
      readEnv,
      execute,
      environment,
    });
  }
  log("Signed Debian-family repository metadata");
}
