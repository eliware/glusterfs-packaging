import verifyIdentity from "./identity.mjs";
import verifyRpmChecksums from "./rpm-checksums.mjs";

export default function validateFiles({ files, format, environment }) {
  const env = environment;
  if (env.LOCAL_PACKAGE_BUILD !== "1" || env.CONDUCTOR_SMOKE_STAGE) {
    verifyIdentity({ files, format, environment });
  } else {
    verifyRpmChecksums(files);
  }
}
