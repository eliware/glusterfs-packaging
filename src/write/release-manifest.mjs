import { createHash as createNodeHash } from "node:crypto";
import { readFile as readFileText } from "node:fs/promises";
import path from "node:path";
import { env, runInteractive } from "../lib.mjs";
import {
  readMetadata as readMetadataFile,
  writeMetadata as writeMetadataFile,
} from "../metadata/io.mjs";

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
  const indexFile = path.join(root, "metadata/repository-index.json");
  const catalogFile = path.join(root, "metadata/catalog.json");
  const [indexText, catalogText] = await Promise.all([
    readFile(indexFile, "utf8"),
    readFile(catalogFile, "utf8"),
  ]);
  const sha256 = (value) => createHash("sha256").update(value).digest("hex");
  const index = await readMetadata(indexFile, { required: ["schema"] });
  const catalog = await readMetadata(catalogFile, { required: ["schema"] });
  const artifacts = Object.values(index.directories || {})
    .flatMap((directory) => directory.entries || [])
    .filter((entry) => entry.type === "file")
    .map((entry) => ({
      path: entry.href,
      size: entry.size,
      modified: entry.modified,
      sha256: entry.sha256,
      ...(entry.package ? { package: entry.package } : {}),
    }));
  const manifest = {
    schema: 1,
    generation,
    generated: now()
      .toISOString()
      .replace(/\.\d{3}Z$/, "Z"),
    catalog_sha256: sha256(catalogText),
    repository_index_sha256: sha256(indexText),
    artifacts,
    images: catalog.images || [],
  };
  const manifestFile = path.join(root, "metadata/release-manifest.json");
  await writeMetadata(manifestFile, manifest, {
    atomic: true,
    required: ["schema", "generation", "catalog_sha256", "repository_index_sha256"],
  });
  const key = readEnv(
    "RELEASE_MANIFEST_SIGNING_KEY",
    readEnv("RPM_SIGNING_KEY", readEnv("APT_SIGNING_KEY")),
  );
  if (!key) {
    if (readEnv("RELEASE_MANIFEST_ALLOW_UNSIGNED", "0") !== "1")
      throw new Error("set RELEASE_MANIFEST_SIGNING_KEY, RPM_SIGNING_KEY, or APT_SIGNING_KEY");
    warn("Writing an explicitly unsigned seed manifest");
    return;
  }
  const passphrase = readEnv(
    "RELEASE_MANIFEST_PASSPHRASE_FILE",
    readEnv("RPM_SIGNING_PASSPHRASE_FILE", readEnv("APT_SIGNING_PASSPHRASE_FILE")),
  );
  const signingEnv = { ...environment };
  delete signingEnv.GPG_TTY;
  await executeInteractive(
    "gpg",
    [
      "--batch",
      "--yes",
      "--no-tty",
      "--armor",
      "--detach-sign",
      "--local-user",
      key,
      ...(passphrase
        ? ["--pinentry-mode", "loopback", "--passphrase-file", passphrase]
        : ["--pinentry-mode", "loopback"]),
      "--output",
      `${manifestFile}.asc`,
      manifestFile,
    ],
    { env: signingEnv },
  );
  log(`Wrote signed release manifest for generation ${generation}`);
}
