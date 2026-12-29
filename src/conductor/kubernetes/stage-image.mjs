import run from "../../lib/run.mjs";
import { readFile } from "node:fs/promises";
import verifyPrivateGhcr from "./verify-private-ghcr.mjs";
import inspectOciImage from "../image/inspect-oci.mjs";

export default async function stageImage(
  { image, repoDir, requestId, environment, expectedLabels },
  execute = run,
  verifyPrivatePackage = verifyPrivateGhcr,
  read = readFile,
) {
  if (repoDir) {
    const target = environment.CONDUCTOR_SMOKE_DISTRIBUTION;
    const variable = "SMOKE_IMAGE_" + target.toUpperCase().replaceAll("-", "_");
    const defaults = {
      "debian-bookworm": "DEBIAN_BUILDER_IMAGE",
      "ubuntu-noble": "UBUNTU_BUILDER_IMAGE",
      "centos-stream-10": "RPM_BUILDER_IMAGE",
    };
    const pinned = environment[variable] || environment[defaults[target]];
    if (!/^ghcr\.io\/eliware\/[a-z0-9.-]+@sha256:[a-f0-9]{64}$/.test(pinned))
      throw new Error("Configure a pinned offline package image for " + target);
    return pinned;
  }
  const repository = environment.CONDUCTOR_SMOKE_REGISTRY_REPOSITORY;
  if (!repository || !/^ghcr\.io\/eliware\/[a-z0-9._/-]+$/.test(repository))
    throw new Error("Set CONDUCTOR_SMOKE_REGISTRY_REPOSITORY to a separate private GHCR package.");
  if (!/^\d+$/.test(requestId || "")) throw new Error("image staging request ID must be decimal");
  await verifyPrivatePackage({
    repository,
    tokenFile: environment.GHCR_TOKEN_FILE,
    readFile: read,
  });
  const reference = repository + ":" + requestId;
  const authFile = environment.CONDUCTOR_GHCR_AUTH_FILE;
  if (!authFile) throw new Error("CONDUCTOR_GHCR_AUTH_FILE is required for GHCR image staging");
  const source = /^(oci|oci-archive):/.test(image) ? image : `docker-daemon:${image}`;
  const sourceImage = await inspectOciImage({ image: source, expectedLabels, run: execute });
  await execute(
    "skopeo",
    ["copy", "--all", "--dest-authfile", authFile, source, `docker://${reference}`],
    {
      capture: true,
    },
  );
  const destinationImage = await inspectOciImage({
    image: `docker://${reference}`,
    authFile,
    expectedLabels,
    run: execute,
  });
  if (destinationImage.digest !== sourceImage.digest)
    throw new Error("staged image digest does not match the OCI export");
  return { reference: `${repository}@${destinationImage.digest}`, labels: destinationImage.labels };
}
