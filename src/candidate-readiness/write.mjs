import crypto from "node:crypto";
import path from "node:path";
import { mkdir, open, readFile, readdir, rename, rm } from "node:fs/promises";
const MANIFEST_NAME = ".candidate-manifest.json";
const READY_NAME = ".candidate-ready.json";
const digestBuffer = (contents) => crypto.createHash("sha256").update(contents).digest("hex");
async function durableWrite(file, contents) {
  const temporary = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`;
  const handle = await open(temporary, "w");
  try {
    await handle.writeFile(contents);
    await handle.sync();
  } finally {
    await handle.close();
  }
  await rename(temporary, file);
}
async function walkFiles(root, current = root, output = []) {
  for (const entry of await readdir(current, { withFileTypes: true })) {
    if (entry.name === MANIFEST_NAME || entry.name === READY_NAME) continue;
    const file = path.posix.join(current, entry.name);
    if (entry.isDirectory()) {
      await walkFiles(root, file, output);
      continue;
    }
    if (!entry.isFile()) throw new Error(`candidate contains unsupported entry: ${file}`);
    const relative = path.posix.relative(root, file).split(path.posix.sep).join("/");
    const contents = await readFile(file);
    output.push({ path: relative, bytes: contents.byteLength, sha256: digestBuffer(contents) });
  }
  return output.sort((left, right) => left.path.localeCompare(right.path));
}
export default async function writeCandidateManifest({ candidateDir, packageDir }) {
  const candidate = path.posix.resolve(candidateDir);
  const packages = path.posix.resolve(packageDir);
  await mkdir(candidate, { recursive: true });
  const relativePackageDir = path.posix.relative(candidate, packages) || ".";
  const entries = await walkFiles(packages);
  const manifest = {
    schema: 1,
    generated: new Date().toISOString(),
    package_dir: relativePackageDir.split(path.posix.sep).join("/"),
    files: entries,
  };
  const manifestContents = `${JSON.stringify(manifest, null, 2)}\n`;
  const manifestPath = path.posix.join(candidate, MANIFEST_NAME);
  const readyPath = path.posix.join(candidate, READY_NAME);
  await rm(readyPath, { force: true });
  await durableWrite(manifestPath, manifestContents);
  await durableWrite(
    readyPath,
    `${JSON.stringify(
      {
        schema: 1,
        manifest: MANIFEST_NAME,
        manifest_sha256: digestBuffer(Buffer.from(manifestContents)),
        file_count: entries.length,
      },
      null,
      2,
    )}\n`,
  );
  return { manifest, manifestPath, readyPath };
}
