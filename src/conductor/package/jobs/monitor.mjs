import assert from "node:assert/strict";
import checkPod from "./policy.mjs";
import sanitize from "../../../lib/sanitize-log.mjs";
import { redactText } from "@eliware/common/redact";

export default async function monitor({
  job,
  request,
  verifyAuthority,
  signal,
  sleep,
  record,
  authorize,
  saveLog,
}) {
  const ns = job.metadata.namespace;
  const jobs = "/apis/batch/v1/namespaces/" + ns + "/jobs";
  const pods = "/api/v1/namespaces/" + ns + "/pods";
  const leases = "/apis/coordination.k8s.io/v1/namespaces/" + ns + "/leases";
  const name = job.metadata.name;
  const lock =
    "lane-" + job.spec.template.spec.containers[0].env.find((item) => item.name === "LANE").value;
  signal.throwIfAborted();
  await verifyAuthority();
  const owner = await request(leases, {
    method: "POST",
    signal,
    body: {
      apiVersion: "coordination.k8s.io/v1",
      kind: "Lease",
      metadata: { name: lock },
      spec: { holderIdentity: name },
    },
  });
  const check = async () => {
    signal.throwIfAborted();
    await verifyAuthority();
    const current = await request(leases + "/" + lock, { signal });
    assert.equal(current.metadata.uid, owner.metadata.uid);
    assert.equal(current.spec.holderIdentity, name);
    return current.metadata;
  };
  await check();
  const created = await request(jobs, { method: "POST", body: job, signal });
  const job_uid = created.metadata.uid;
  assert.match(job_uid, /^[a-z0-9-]+$/);
  const expected = job.spec.template.spec;
  checkPod(created.spec.template.spec, expected);
  let pod_uid;
  const url = jobs + "/" + name;
  try {
    for (let poll = 0; poll < 1260; poll++) {
      await check();
      const state = await request(url, { signal });
      assert.equal(state.metadata.uid, job_uid);
      const { items } = await request(
        pods + "?labelSelector=batch.kubernetes.io%2Fjob-name%3D" + name,
        { signal },
      );
      assert(items.length <= 1, "multiple package Pods");
      const [pod] = items;
      if (pod) {
        checkPod(pod.spec, expected);
        assert(pod.metadata.ownerReferences.some((ref) => ref.controller && ref.uid === job_uid));
        const uid = pod.metadata.uid;
        assert.match(uid, /^[a-z0-9-]+$/);
        if (!pod_uid) {
          pod_uid = uid;
          await record({ job_uid, pod_uid });
          await authorize(job_uid + ":" + pod_uid);
        }
        assert.equal(uid, pod_uid, "replacement package Pod");
        const status = pod.status;
        assert.notEqual(status.reason, "NodeLost", "package node lost");
        const ended = status.containerStatuses?.find((item) => item.name === "builder")?.state
          .terminated;
        const terminal = state.status?.conditions?.find(
          (c) => c.status === "True" && ["Complete", "Failed"].includes(c.type),
        );
        if (
          terminal &&
          ended &&
          !state.status.active &&
          !state.status.terminating &&
          ["Failed", "Succeeded"].includes(status.phase)
        ) {
          assert.notEqual(ended.reason, "ContainerStatusUnknown", "unconfirmed termination");
          const logs = await request(
            pods + "/" + pod.metadata.name + "/log?container=builder&limitBytes=1048576",
            { signal },
          );
          await saveLog(redactText(sanitize(logs)));
          const metadata = await check();
          const remove = async (path, uid, resourceVersion) =>
            request(path, {
              method: "DELETE",
              body: {
                apiVersion: "v1",
                kind: "DeleteOptions",
                propagationPolicy: "Foreground",
                preconditions: { uid, resourceVersion },
              },
              signal,
            });
          await remove(url, job_uid, state.metadata.resourceVersion);
          await remove(leases + "/" + lock, metadata.uid, metadata.resourceVersion);
          if (terminal.type !== "Complete" || status.phase !== "Succeeded" || ended.exitCode !== 0)
            throw Object.assign(new Error("package Job failed"), {
              remoteBuildMayBeRunning: false,
            });
          return { job_uid, pod_uid };
        }
      } else assert(!pod_uid, "package Pod disappeared");
      await sleep(3000, undefined, { signal });
    }
    throw new Error("package Job timeout requires recovery");
  } catch (error) {
    if (signal.aborted) {
      await request(url, {
        method: "DELETE",
        body: {
          apiVersion: "v1",
          kind: "DeleteOptions",
          propagationPolicy: "Foreground",
          preconditions: { uid: job_uid },
        },
      });
    }
    throw error;
  }
}
