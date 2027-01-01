import path from "node:path";

const sharedFiles = [
  "containers/package-job.sh",
  "containers/save-workspace.sh",
  "bin/build-rpms.mjs",
  "src/python-patch.mjs",
  "patches/python312-version-detection.patch",
  "config/el10-x86_64.env",
  "src/lib",
  "src/package-build/rpms.mjs",
  "src/package-build/rpms",
  "src/package-build/patch.mjs",
  "src/package-build/source",
];

export default async function createPackageBuildContext({
  sourceRoot,
  contextRoot,
  lane,
  mkdir,
  cp,
  rm,
  exists,
}) {
  if (!path.isAbsolute(sourceRoot) || !path.isAbsolute(contextRoot))
    throw new Error("package build context paths must be absolute");
  if (lane?.format !== "rpm" || lane.distribution !== "epel10")
    throw new Error("package build context requires a supported lane");
  const sources = sharedFiles;
  for (const relativePath of sources)
    if (!(await exists(path.join(sourceRoot, relativePath))))
      throw new Error(`package build context input is missing: ${relativePath}`);
  await rm(contextRoot, { recursive: true, force: true });
  await mkdir(contextRoot, { recursive: true });
  for (const relativePath of sources) {
    const source = path.join(sourceRoot, relativePath);
    const destination = path.join(contextRoot, relativePath);
    await mkdir(path.dirname(destination), { recursive: true });
    await cp(source, destination, { recursive: true, errorOnExist: true, force: false });
  }
  return { context: contextRoot };
}
