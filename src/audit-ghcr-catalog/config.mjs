import path from "node:path";
import env from "../lib/env.mjs";
export default function auditConfig(options = {}, readEnv = env) {
  const {
    catalogFile = readEnv(
      "CATALOG_FILE",
      path.join(
        readEnv("PUBLISH_ROOT", "/var/eliware/glusterfs-repository"),
        "metadata/catalog.json",
      ),
    ),
    owner = readEnv("GHCR_OWNER", "eliware"),
    packages = readEnv(
      "GHCR_PACKAGES",
      "alma10-gluster,centos10-gluster,debian12-gluster,oracle10-gluster,rocky10-gluster,ubuntu24-gluster",
    )
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
  } = options;
  return { catalogFile, owner, packages };
}
