import { jest } from "@jest/globals";

export const lane = {
  id: "epel10-stable",
  format: "rpm",
  distribution: "epel10",
  sourceCommit: "a".repeat(40),
};

export const options = {
  request: jest.fn(),
  environment: {
    CONDUCTOR_SMOKE_NAMESPACE: "smoke",
    CONDUCTOR_SMOKE_PVC: "packaging",
    CONDUCTOR_WORKSPACE_PVC_SUBPATH: "staging/workspaces",
    CONDUCTOR_SMOKE_RESULT_PVC_SUBPATH: "staging/results",
    CONDUCTOR_SMOKE_FUSE_DEVICE: "devices.example.org/fuse",
    CONDUCTOR_SMOKE_NODE_SELECTOR: '{"eliware.org/pool":"disposable"}',
  },
  lane,
  runId: "run-1",
  requestId: "12345678-1234-1234-1234-123456789abc",
  attempt: 2,
  candidateDigest: `sha256:${"b".repeat(64)}`,
  candidateDir: "/work/run-1/candidate",
  workspaceRoot: "/work",
  smokeResultRoot: "/state/smoke-results",
  image: `ghcr.io/eliware/builder@sha256:${"c".repeat(64)}`,
  readFile: jest.fn(async () =>
    JSON.stringify({
      run_id: "run-1",
      lane: lane.id,
      request_id: "12345678-1234-1234-1234-123456789abc",
      attempt: 2,
      distribution: "epel10",
      stage: "smoke-1",
      source_commit: lane.sourceCommit,
      candidate_digest: `sha256:${"b".repeat(64)}`,
      checks: {},
    }),
  ),
  mkdir: jest.fn(async () => {}),
  sleep: jest.fn(async () => {}),
  log: jest.fn(),
};

export function successRequest() {
  return jest.fn(async (url, request = {}) => {
    if (request.method === "POST") return {};
    if (request.method === "DELETE") return null;
    if (url.includes("/jobs/gluster-smoke-")) return { status: { succeeded: 1 } };
    if (url.includes("/pods?labelSelector="))
      return { items: [{ metadata: { name: "smoke-pod" } }] };
    if (url.includes("/pods/smoke-pod/log")) return "smoke logs";
    throw new Error(`unexpected request ${url}`);
  });
}
