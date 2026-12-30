import { createHash } from "node:crypto";
import verifyOutput from "../../../conductor/run/package/buildkit/verify/output.mjs";

export default function verifyIdentity({ files, format, environment: env }) {
  const json = (name) => JSON.parse(files.find((file) => file.name === name).data);
  const bundle = json("bundle.json");
  const proof = json("result.json").build;
  verifyOutput({
    files,
    bundle,
    proof,
    expected: {
      lane: env.CONDUCTOR_SMOKE_LANE,
      request_id: env.CONDUCTOR_SMOKE_REQUEST_ID,
      attempt: Number(env.CONDUCTOR_SMOKE_ATTEMPT),
    },
  });
  const digest =
    "sha256:" + createHash("sha256").update(JSON.stringify(bundle.files)).digest("hex");
  if (
    proof.lane !== bundle.lane ||
    proof.request_id !== bundle.request_id ||
    proof.attempt !== bundle.attempt ||
    digest !== env.CONDUCTOR_SMOKE_CANDIDATE_DIGEST ||
    JSON.stringify(proof.outputs) !== JSON.stringify(bundle.files) ||
    proof.source_commit !== env.CONDUCTOR_SOURCE_REVISION ||
    proof.inputs.format !== format
  )
    throw new Error("Package candidate identity mismatch");
}
