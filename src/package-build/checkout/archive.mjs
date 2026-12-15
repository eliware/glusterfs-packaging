import crypto from "node:crypto";
import path from "node:path";

export default async function extractDebArchive({
  workspace,
  sourceDir,
  config,
  has,
  executeInteractive,
  openStream,
  remove,
}) {
  const archive = path.join(workspace, "debian-packaging.tar.xz");
  if (!config.DEB_PACKAGING_URL || !config.DEB_PACKAGING_SHA256)
    throw new Error("DEB_PACKAGING_URL and DEB_PACKAGING_SHA256 are required");
  if (!(await has(archive)))
    await executeInteractive("curl", [
      "--fail",
      "--location",
      "--retry",
      "5",
      "--output",
      archive,
      config.DEB_PACKAGING_URL,
    ]);
  const hash = crypto.createHash("sha256");
  for await (const chunk of openStream(archive)) hash.update(chunk);
  const digest = hash.digest("hex");
  if (digest !== config.DEB_PACKAGING_SHA256)
    throw new Error("DEB packaging archive checksum mismatch: " + digest);
  await remove(path.join(sourceDir, "debian"), { recursive: true, force: true });
  await executeInteractive("tar", ["-xJf", archive, "-C", sourceDir]);
}
