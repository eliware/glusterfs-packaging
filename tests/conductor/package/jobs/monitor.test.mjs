import { expect, test } from "@jest/globals";
import fixture from "../../../../test-fixtures/package-job.mjs";
import monitor from "../../../../src/conductor/package/jobs/monitor.mjs";
const deletes = (o) => o.request.mock.calls.filter(([, v]) => v.method === "DELETE");
test("records one writer before permission and removes only terminal resources", async () => {
  const { options, pod, data, state } = fixture();
  data.items = [];
  const status = pod.status;
  pod.status = { phase: "Running" };
  const done = state.status;
  delete state.status;
  options.sleep
    .mockImplementationOnce(() => (data.items = [pod]))
    .mockImplementationOnce(() => {
      pod.status = status;
      state.status = done;
    });
  await expect(monitor(options)).resolves.toEqual({ job_uid: "job", pod_uid: "pod" });
  expect(options.authorize).toHaveBeenCalledWith("job:pod");
  expect(options.record.mock.invocationCallOrder[0]).toBeLessThan(
    options.authorize.mock.invocationCallOrder[0],
  );
  expect(options.saveLog.mock.calls[0][0]).not.toContain("sensitive");
  expect(deletes(options).map(([, v]) => v.body.preconditions.uid)).toEqual(["job", "lease"]);
});
test("holds the lane on cancellation, replacement, lost authority or disappearance", async () => {
  for (const change of [
    (f) => (f.pod.metadata.uid = "new"),
    (f) => (f.data.items = []),
    (f) => f.data.items.push(f.pod),
    (f) => (f.pod.status.reason = "NodeLost"),
    (f) => (f.pod.status.containerStatuses[0].state.terminated.reason = "ContainerStatusUnknown"),
    (f) => (f.lease.spec.holderIdentity = "other"),
    (f) => f.pod.spec.containers[0].env.push({ name: "TOKEN", value: "bad" }),
    (f) => (f.state.metadata.uid = "new"),
  ]) {
    const f = fixture();
    f.state.status.active = 1;
    f.options.sleep.mockImplementationOnce(() => {
      change(f);
      f.state.status.active = 0;
    });
    await expect(monitor(f.options)).rejects.toThrow();
    expect(deletes(f.options)).toHaveLength(0);
    expect(f.options.authorize).toHaveBeenCalledTimes(1);
  }
});
test("holds the lock after timeout without terminal proof", async () => {
  const { options, data } = fixture();
  data.items = [];
  await expect(monitor(options)).rejects.toThrow("timeout");
  expect(deletes(options)).toHaveLength(0);
});
test("collects logs and frees the lane after confirmed failures", async () => {
  for (const mutate of [
    (f) => (f.state.status.conditions[0].type = "Failed"),
    (f) => (f.pod.status.phase = "Failed"),
    (f) => (f.pod.status.containerStatuses[0].state.terminated.exitCode = 137),
  ]) {
    const f = fixture();
    mutate(f);
    await expect(monitor(f.options)).rejects.toMatchObject({ remoteBuildMayBeRunning: false });
    expect(deletes(f.options)).toHaveLength(2);
  }
});

test("cancels the exact Job and keeps the lane locked while termination is uncertain", async () => {
  const f = fixture();
  f.state.status.active = 1;
  f.options.sleep.mockImplementationOnce(() => f.control.abort());
  await expect(monitor(f.options)).rejects.toThrow();
  expect(deletes(f.options).map(([, v]) => v.body.preconditions.uid)).toEqual(["job"]);
});
