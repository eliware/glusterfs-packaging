import listFiles from "../../candidate-readiness/files.mjs";
import { randomUUID, createHash } from "node:crypto";
import { cp, mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import createClient from "./client.mjs";
import runJob from "./run-smoke-job.mjs";
import stageImage from "./stage-image.mjs";

export default async function runLifecycle(
  { image, script, repoDir, format, target, runId },
  {
    environment = process.env,
    stage = stageImage,
    submit = runJob,
    read = readFile,
    copy = cp,
    make = mkdir,
    remove = rm,
    client = createClient,
  } = {},
) {
  const requestId = randomUUID();
  const workspaceRoot =
    environment.CONDUCTOR_WORKSPACE_ROOT || "/var/lib/gluster-packaging/workspaces";
  const smokeResultRoot =
    environment.CONDUCTOR_SMOKE_RESULT_ROOT || "/var/lib/gluster-packaging/smoke-results";
  const candidateDir = path.join(workspaceRoot, "isolated-smoke", requestId);
  const token = await read(
    environment.CONDUCTOR_KUBERNETES_TOKEN_FILE ||
      "/var/run/secrets/kubernetes.io/serviceaccount/token",
    "utf8",
  );
  const request = client({
    apiRoot: environment.CONDUCTOR_KUBERNETES_API || "https://kubernetes.default.svc:443",
    token: token.trim(),
  });
  const pinned = await stage({ image, repoDir, requestId, environment });
  try {
    await make(candidateDir, { recursive: true });
    if (repoDir) await copy(repoDir, candidateDir, { recursive: true });
    const candidateDigest = repoDir
      ? "sha256:" +
        createHash("sha256")
          .update(JSON.stringify(await listFiles(candidateDir)))
          .digest("hex")
      : pinned.split("@")[1];
    const result = await submit({
      request,
      environment,
      requestId,
      runId,
      workspaceRoot,
      smokeResultRoot,
      candidateDir,
      candidateDigest,
      lane: {
        id: target,
        format,
        distributionId: target,
        sourceCommit: environment.CONDUCTOR_SOURCE_REVISION,
      },
      image: pinned,
      stage: repoDir ? "smoke-2" : "smoke-3",
      command: ["bash", "-euc"],
      args: [script],
      mkdir: make,
      readFile: read,
      captureLogs: true,
    });
    return { code: 0, stdout: result, stderr: "" };
  } finally {
    await remove(candidateDir, { recursive: true, force: true });
  }
}
