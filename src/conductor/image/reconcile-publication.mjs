import inspectOciImage from "./inspect-oci.mjs";

export default async function reconcileImagePublication({
  pending,
  expectedImage,
  lane,
  distribution,
  authFile,
  run,
}) {
  if (!pending || typeof pending !== "object")
    throw new Error("pending image publication data is required");
  if (
    pending.destination !== expectedImage ||
    !/^sha256:[a-f0-9]{64}$/.test(pending.digest || "") ||
    !pending.result
  )
    throw new Error("pending image publication identity is incomplete or mismatched");
  if (
    pending.result.image !== expectedImage ||
    pending.result.distribution !== distribution ||
    pending.result.source_commit !== lane.sourceCommit ||
    pending.result.build?.manifest_digest !== pending.digest
  )
    throw new Error("pending image result does not match its lane or intended digest");
  let published;
  try {
    published = await inspectOciImage({
      image: `docker://${expectedImage}`,
      authFile,
      run,
    });
  } catch (error) {
    throw new Error(
      `image publication remains uncertain for request ${pending.result.request_id}, stage publication`,
      { cause: error },
    );
  }
  if (published.digest !== pending.digest)
    throw new Error(
      `image publication conflicts with request ${pending.result.request_id}: expected ${pending.digest}, found ${published.digest}`,
    );
  return { ...pending.result, digest: published.digest };
}
