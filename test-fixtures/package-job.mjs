import { jest } from "@jest/globals";
import { lane, builderImage } from "./conductor/package-buildkit.mjs";
import manifest from "../src/conductor/package/jobs/manifest.mjs";

export const args = {
  lane,
  builderImage,
  expectedSource: "fixture:/volume",
  verifyStorage: () => "fixture:/volume",
  requestId: "123",
  attempt: 1,
  fields: { conductor_run_id: "456", candidate_dir: "/work/456/epel10-stable", channel: "stable" },
  buildArgs: [
    "NODE_RUNTIME_IMAGE=ghcr.io/eliware/centos10-node26@sha256:" + "b".repeat(64),
    "BUILDER_IMAGE=" + builderImage,
  ],
  identity: "identity",
  bundle: "abc",
};

export default function fixture() {
  const job = manifest(args);
  const lease = {
    metadata: { uid: "lease", resourceVersion: "1" },
    spec: { holderIdentity: job.metadata.name },
  };
  const state = {
    metadata: { uid: "job", resourceVersion: "2" },
    status: { conditions: [{ type: "Complete", status: "True" }] },
  };
  const pod = {
    metadata: {
      uid: "pod",
      name: "builder-1",
      ownerReferences: [{ controller: true, uid: "job" }],
    },
    spec: JSON.parse(JSON.stringify(job.spec.template.spec)),
    status: {
      phase: "Succeeded",
      containerStatuses: [{ name: "builder", state: { terminated: { exitCode: 0 } } }],
    },
  };
  const data = { items: [pod] };
  const request = jest.fn(async (url, { body, method }) => {
    if (method === "DELETE") return {};
    if (url.includes("/leases")) return lease;
    if (method === "POST") {
      pod.spec = JSON.parse(JSON.stringify(body.spec.template.spec));
      return { ...body, metadata: state.metadata };
    }
    if (url.includes("/log?")) return "token=sensitive";
    if (url.includes("/pods?")) return data;
    return state;
  });
  const control = new AbortController();
  const options = {
    job,
    request,
    verifyAuthority: jest.fn(),
    signal: control.signal,
    sleep: jest.fn(),
    record: jest.fn(),
    authorize: jest.fn(),
    saveLog: jest.fn(),
  };
  return { job, lease, state, pod, data, control, options };
}
