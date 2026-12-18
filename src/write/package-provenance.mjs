import { access, cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { repoRoot } from "../lib/values.mjs";
import { default as runInteractive } from "../lib/run-interactive.mjs";
import createPackageProvenanceWriterArgs from "./package-provenance/arguments.mjs";
import stagePackageProvenanceAssets from "./package-provenance/assets.mjs";

export default async function writePackageProvenance(
  { outputDir, packageRoot, recordFile, format, assets = [] } = {},
  dependencies = {},
) {
  const {
    copy = cp,
    createDir = mkdir,
    makeTempDir = mkdtemp,
    list = readdir,
    read = readFile,
    removePath = rm,
    write = writeFile,
    pathAccess = access,
    root = repoRoot,
    executeInteractive = runInteractive,
    environment = process.env,
    log = console.log,
    tempRoot = os.tmpdir(),
  } = dependencies;
  if (!outputDir) throw new Error("missing --output-dir");
  if (!packageRoot) throw new Error("missing --package-root");
  if (!format) throw new Error("missing --format");
  if (!["rpm", "deb"].includes(format)) throw new Error(`unsupported format: ${format}`);
  const finalRecordFile = recordFile || path.join(outputDir, "provenance.json");
  const stage = await makeTempDir(path.join(tempRoot, "gluster-package-provenance-"));
  try {
    const payload = path.join(stage, "payload");
    await copy(packageRoot, payload, { recursive: true });
    for (const name of [
      "assets",
      "provenance.json",
      "provenance.json.asc",
      "checksums.sha256",
      "validation.json",
      "container-validation.json",
    ])
      await removePath(path.join(payload, name), { recursive: true, force: true });
    let recordPath = finalRecordFile;
    if (
      finalRecordFile.endsWith("/provenance.json") ||
      finalRecordFile.endsWith("\\provenance.json")
    ) {
      const existing = JSON.parse(await read(finalRecordFile, "utf8"));
      recordPath = path.join(stage, "record.json");
      await write(recordPath, `${JSON.stringify(existing.record, null, 2)}\n`);
    }
    const stagedAssets = path.join(stage, "assets");
    await createDir(stagedAssets, { recursive: true });
    const stagedAssetNames = await stagePackageProvenanceAssets({
      outputDir,
      stagedAssets,
      assets,
      list,
      copy,
      pathAccess,
    });
    const writerArgs = createPackageProvenanceWriterArgs({
      root,
      outputDir,
      recordPath,
      payload,
      stagedAssets,
      assets,
      stagedAssetNames,
    });
    await executeInteractive("node", writerArgs, { env: environment });
    log(`Rebuilt final ${format} package provenance in ${outputDir}`);
  } finally {
    await removePath(stage, { recursive: true, force: true });
  }
}
