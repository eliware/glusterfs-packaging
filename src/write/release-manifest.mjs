import { createHash as createNodeHash } from "node:crypto";
import { readFile as readFileText } from "node:fs/promises";
import path from "node:path";
import buildReleaseManifest from "./release-manifest/build.mjs";
import signReleaseManifest from "./release-manifest/sign.mjs";
import { default as env } from "../lib/env.mjs";
import { default as runInteractive } from "../lib/run-interactive.mjs";
import { default as readMetadataFile } from "../metadata/io/read.mjs";
import { default as writeMetadataFile } from "../metadata/io/write.mjs";

export default async function writeReleaseManifest(
  root,
  generation = "unknown",
  dependencies = {},
) {
  const {
    readEnv = env,
    readFile = readFileText,
    readMetadata = readMetadataFile,
    writeMetadata = writeMetadataFile,
    executeInteractive = runInteractive,
    createHash = createNodeHash,
    environment = process.env,
    now = () => new Date(),
    log = console.log,
    warn = console.warn,
  } = dependencies;
  if (!root) throw new Error("missing --root");
  const manifest = await buildReleaseManifest({
    root,
    generation,
    readFile,
    readMetadata,
    createHash,
    now,
  });
  const manifestFile = path.join(root, "metadata/release-manifest.json");
  await writeMetadata(manifestFile, manifest, {
    atomic: true,
    required: ["schema", "generation", "catalog_sha256", "repository_index_sha256"],
  });
  if (
    !(await signReleaseManifest({ manifestFile, readEnv, environment, executeInteractive, warn }))
  )
    return;
  log(`Wrote signed release manifest for generation ${generation}`);
}
