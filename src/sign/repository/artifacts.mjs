import signAndVerifyRpmPackages from "./packages.mjs";
import signRpmRepositoryMetadata from "./metadata.mjs";
import writeAndSignRpmChecksums from "./checksums.mjs";

export default async function signRpmRepositoryArtifacts(dependencies) {
  await signAndVerifyRpmPackages(dependencies);
  await signRpmRepositoryMetadata(dependencies);
  await writeAndSignRpmChecksums(dependencies);
}
