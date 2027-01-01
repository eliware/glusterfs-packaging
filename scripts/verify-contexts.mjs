import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import createPackageBuildContext from "../src/conductor/package/build-context.mjs";

import exists from "../src/lib/exists.mjs";
import run from "../src/lib/run.mjs";

const sourceRoot = path.resolve(import.meta.dirname, "..");
const root = await mkdtemp(path.join(await realpath(tmpdir()), "fresh-contexts-"));
const targets = ["stable", "rolling"].map((channel) => ({
  format: "rpm",
  distribution: "epel10",
  channel,
}));
async function checkPackage(lane) {
  const { distribution, format, channel } = lane;
  const { context } = await createPackageBuildContext({
    sourceRoot,
    contextRoot: path.join(root, distribution, channel),
    lane,
    mkdir,
    cp,
    rm,
    exists,
  });
  const config = "el10-x86_64";
  const env = {
    PACKAGE_FORMAT: format,
    BUILD_CONFIG: path.join(context, "config", config + ".env"),
  };
  const options = { cwd: context, env, capture: true };
  const isolated = ["--permission", "--allow-fs-read=" + context];
  const launcher = "bin/build-" + format + "s.mjs";
  // Deny writes and child processes after the real entrypoint reads its configuration.
  await assert.rejects(run(process.execPath, [...isolated, launcher], options), (error) => {
    assert.match(error.stderr, /ERR_ACCESS_DENIED/);
    return true;
  });
  console.log("RPM context passed", channel);
}
try {
  for (const lane of targets) await checkPackage(lane);
} finally {
  await rm(root, { recursive: true, force: true });
}
