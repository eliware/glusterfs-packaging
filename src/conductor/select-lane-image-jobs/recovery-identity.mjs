export default function getImageRecoveryIdentity(result) {
  if (result?.build?.provider !== "buildkit") return undefined;
  if (result.request_id !== result.build.request_id || result.attempt !== result.build.attempt)
    throw new Error("pending image request or build attempt does not match its checkpoint");
  return {
    request_id: result.request_id,
    attempt: result.attempt,
    build_request_id: result.build.request_id,
    build_attempt: result.build.attempt,
  };
}
