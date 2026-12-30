import { mkdir as make, cp as copy, rm as remove } from "node:fs/promises";
import has from "../../../lib/exists.mjs";
import path from "node:path";

function dockerfileFor({ format, distribution }) {
  if (format === "deb") return "containers/debian12-gluster.Dockerfile";
  if (format !== "rpm") throw new Error("image context requires an RPM or DEB lane");
  if (distribution === "oracle") return "containers/oracle10-gluster.Dockerfile";
  return "containers/centos10-gluster.Dockerfile";
}

export default async function createImageBuildContext({
  sourceRoot,
  contextRoot,
  lane,
  distribution,
  packageRepositoryRoot,
  packageSigningKeyRoot,
  mkdir = make,
  cp = copy,
  rm = remove,
  exists = has,
}) {
  if (!path.isAbsolute(sourceRoot) || !path.isAbsolute(contextRoot))
    throw new Error("image build context paths must be absolute");
  if (!lane) throw new Error("image build context requires a supported package lane");
  const dockerfile = dockerfileFor({ format: lane.format, distribution });
  const files = [dockerfile, "bin/gluster-bootstrap.mjs"];
  if (lane.format === "deb") files.push("assets/eliware-brand.svg");
  for (const relativePath of files)
    if (!(await exists(path.join(sourceRoot, relativePath))))
      throw new Error(`image build context input is missing: ${relativePath}`);
  for (const [label, root] of [
    ["package repository", packageRepositoryRoot],
    ["package signing keys", packageSigningKeyRoot],
  ])
    if (!root || !path.isAbsolute(root) || !(await exists(root)))
      throw new Error(`${label} context must be an existing absolute path`);
  await rm(contextRoot, { recursive: true, force: true });
  await mkdir(contextRoot, { recursive: true });
  for (const relativePath of files) {
    const source = path.join(sourceRoot, relativePath);
    const destination = path.join(contextRoot, relativePath);
    await mkdir(path.dirname(destination), { recursive: true });
    await cp(source, destination, { recursive: true, errorOnExist: true, force: false });
  }
  return {
    context: contextRoot,
    dockerfile: path.join(contextRoot, dockerfile),
    namedContexts: [
      { name: "package-repository", path: packageRepositoryRoot },
      { name: "repository-key", path: packageSigningKeyRoot },
    ],
  };
}
