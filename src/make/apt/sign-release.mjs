import signAptRelease from "../../sign/apt/release.mjs";

export default async function signRelease(options) {
  return signAptRelease(options);
}
