import { test, expect } from "@jest/globals";
import fixture from "../../../../test-fixtures/package-job.mjs";
import check from "../../../../src/conductor/package/jobs/policy.mjs";
test("rejects mount, credential and worker substitutions", () => {
  const spec = fixture().pod.spec;
  for (const change of [
    (p) => (p.volumes[0].persistentVolumeClaim.claimName = "private"),
    (p) => (p.containers[0].volumeMounts[0].subPath = "ubuntu-stable"),
    (p) => (p.containers[0].volumeMounts[1].subPath = "../private"),
    (p) => (p.serviceAccountName = "privileged"),
    (p) => (p.automountServiceAccountToken = true),
    (p) => (p.containers[0].envFrom = [{ secretRef: { name: "key" } }]),
    (p) => (p.initContainers = [{ image: "other" }]),
    (p) => (p.hostNetwork = true),
  ]) {
    const actual = JSON.parse(JSON.stringify(spec));
    change(actual);
    expect(() => check(actual, spec)).toThrow();
  }
});
