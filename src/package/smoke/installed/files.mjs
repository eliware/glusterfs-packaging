import verifyIdentity from "./identity.mjs";
import verifyRpmChecksums from "./rpm-checksums.mjs";
import verifyDeb from "../../../conductor/run/package/buildkit/verify/deb-metadata.mjs";

export default function validateFiles({ files, format, environment }) {
  const env = environment;
  if (env.LOCAL_PACKAGE_BUILD !== "1" || env.CONDUCTOR_SMOKE_STAGE) {
    verifyIdentity({ files, format, environment });
  } else if (format === "rpm") {
    verifyRpmChecksums(files);
  }
  if (format === "deb") {
    const [distribution, suite] = env.SMOKE_DISTRIBUTION.split("-");
    const packageVersion = env.CONDUCTOR_SMOKE_STAGE
      ? JSON.parse(files.find((f) => f.name === "build-proof.json").data).inputs.package_version
      : env.PACKAGE_VERSION;
    verifyDeb({ files, lane: { distribution, suite, packageVersion } });
  }
}
