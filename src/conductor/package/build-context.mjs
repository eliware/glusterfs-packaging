import path from "node:path";

const sharedFiles = [
  "containers/workflow-package-build.Dockerfile",
  "containers/package-job.sh",
  "containers/save-workspace.sh",
  "bin/build-ram-package.mjs",
  "bin/build-rpms.mjs",
  "bin/build-debs.mjs",
  "bin/make-apt-repository.mjs",
  "src/python-patch.mjs",
  "patches/python312-version-detection.patch",
];
const sharedDirectories = ["src/lib", "src/package-build", "src/make", "src/sign/apt"];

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
  if (!lane || !["rpm", "deb"].includes(lane.format))
    throw new Error("package build context requires a supported lane");
  const configName =
    lane.format === "rpm"
      ? "config/el10-x86_64.env"
      : `config/${lane.distribution}-${lane.suite}-amd64.env`;
  const sources = [...sharedFiles, configName, ...sharedDirectories];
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
  return {
    context: contextRoot,
    dockerfile: path.join(contextRoot, "containers/workflow-package-build.Dockerfile"),
  };
}
