#!/usr/bin/env node
import path from "node:path";
import { env, parseEnvFile, repoRoot, runInteractive } from "../src/lib.mjs";
import stageRamWorkspace from "../src/package-build/ram-workspace.mjs";
import syncRamCache from "../src/package-build/sync-ram-cache.mjs";

const format = env("PACKAGE_FORMAT");
const config = await parseEnvFile(env("BUILD_CONFIG"));
await stageRamWorkspace({
  format,
  sourceCommit: env("SOURCE_COMMIT"),
  upstream: config.UPSTREAM_REPOSITORY || "https://github.com/gluster/glusterfs.git",
});
await runInteractive(process.execPath, [path.join(repoRoot, `bin/build-${format}s.mjs`)]);
await syncRamCache({});
