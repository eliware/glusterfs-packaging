import reconcileImagePublication from "../image/reconcile-publication.mjs";
import getImageRecoveryIdentity from "./recovery-identity.mjs";
import verifyBuildProof from "../../verify/build-proof.mjs";
import verifyPendingImageBuild from "./verify-build-proof.mjs";

export default async function recoverPendingImagePublication({
  pendingPublication,
  expectedImage,
  runId,
  lane,
  distribution,
  packagingCommit,
  env,
  run,
  readFile,
}) {
  const pendingResult = pendingPublication.result;
  const recoveryIdentity = getImageRecoveryIdentity(pendingResult, {
    runId,
    lane,
    distribution,
    packagingCommit,
  });
  await verifyPendingImageBuild({ pendingResult, readFile, run, verifyBuildProof });
  const recoveredResult = await reconcileImagePublication({
    pending: pendingPublication,
    expectedImage,
    lane,
    distribution,
    authFile: env("CONDUCTOR_GHCR_AUTH_FILE", ""),
    run,
  });
  return { recoveredResult, recoveryIdentity };
}
