import path from "node:path";
import { mkdir, readFile, readdir, rm } from "node:fs/promises";

export default async function removeExpiredPreviewGenerations({
  mode,
  candidate,
  packageFormat,
  publishRoot,
  releaseTarget,
}) {
  if (mode !== "preview") return;
  const debTargets = {
    "debian-rolling": "debian/bookworm/amd64/previews",
    "ubuntu-rolling": "ubuntu/noble/amd64/previews",
  };
  const prefix =
    packageFormat === "deb"
      ? candidate?.match(/^(debian-rolling|ubuntu-rolling)-/)?.[1]
      : "epel10-rolling";
  if (!prefix) return;
  const previewRoot = releaseTarget(
    packageFormat === "deb" ? debTargets[prefix] : "el10/x86_64/previews",
  );
  await mkdir(previewRoot, { recursive: true });
  const names = (await readdir(previewRoot, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() || entry.isSymbolicLink())
    .map((entry) => entry.name)
    .filter(
      (name) =>
        name.startsWith(`${prefix}-`) &&
        /^\d{4}\.\d{2}\.\d{2}-[0-9a-f]+$/.test(name.slice(prefix.length + 1)),
    )
    .sort()
    .reverse();
  for (const name of names.slice(30)) {
    await rm(path.posix.join(previewRoot, name), { recursive: true, force: true });
    for (const generationName of await readdir(path.posix.join(publishRoot, ".generations"))) {
      const generationDir = path.posix.join(publishRoot, ".generations", generationName);
      try {
        const record = JSON.parse(
          await readFile(path.posix.join(generationDir, "generation.json"), "utf8"),
        );
        if (record.mode === "preview" && record.candidate === name)
          await rm(generationDir, { recursive: true, force: true });
      } catch {
        // Ignore incomplete or removed generation records.
      }
    }
  }
}
