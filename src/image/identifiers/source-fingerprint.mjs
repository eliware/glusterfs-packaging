import crypto from "node:crypto";
export default function sourceFingerprint({
  sourceRef,
  sourceCommit,
  baseDigest,
  rpmMetadataSha256,
}) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify({ sourceRef, sourceCommit, baseDigest, rpmMetadataSha256 }))
    .digest("hex");
}
