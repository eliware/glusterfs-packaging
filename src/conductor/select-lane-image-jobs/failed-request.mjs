import path from "node:path";
import retrySafe from "../run/image/buildkit/retry-safe.mjs";

export default async function checkFailedRequest({
  imageCheckpoint,
  lane,
  distribution,
  env,
  exists,
  readFile,
}) {
  if (imageCheckpoint?.status !== "failed") return;
  const match = /^\/metadata\/runs\/(\d+)\/([^/]+)\/([^/]+)\/failure\/provenance\.json$/.exec(
    imageCheckpoint.provenance,
  );
  if (!match) return;
  const [, runId, id, target] = match;
  const invalid = new Error("Previous image request requires recovery");
  if (id !== lane.id || target !== distribution || imageCheckpoint.distribution !== distribution)
    throw invalid;
  const workspaceRoot = env("CONDUCTOR_WORKSPACE_ROOT", "/var/lib/gluster-packaging/workspaces");
  const result = path.join(workspaceRoot, runId, id, "image-" + distribution + ".json");
  if (await exists(result)) throw invalid;
  const file = result + ".request.json";
  if (!(await exists(file))) return;
  const saved = JSON.parse(await readFile(file, "utf8"));
  if (
    saved.run_id !== runId ||
    saved.lane !== id ||
    saved.distribution !== distribution ||
    typeof saved.request_id !== "string" ||
    !/^\d+$/.test(saved.request_id) ||
    !Number.isSafeInteger(saved.attempt) ||
    saved.attempt < 1 ||
    !/^[a-f0-9]{64}$/.test(saved.input_hash) ||
    !(await retrySafe(saved, { workspaceRoot, runId, lane: id, exists }))
  )
    throw invalid;
}
