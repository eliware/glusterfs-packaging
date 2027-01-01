import assert from "node:assert/strict";

// Compare admitted objects before granting a Pod permission to write.
export default function checkPod(actual, expected) {
  for (const key of [
    "serviceAccountName",
    "automountServiceAccountToken",
    "restartPolicy",
    "enableServiceLinks",
  ])
    assert.equal(actual[key], expected[key], key);
  for (const key of ["hostNetwork", "hostPID", "hostIPC", "ephemeralContainers"])
    assert(!actual[key], key);
  assert.deepEqual(actual.securityContext, expected.securityContext);
  assert.deepEqual(actual.volumes, expected.volumes, "unexpected build volumes");
  assert.deepEqual(actual.initContainers ?? [], []);
  for (const kind of ["containers"]) {
    assert.equal(actual[kind].length, 1);
    const [container] = actual[kind];
    const [wanted] = expected[kind];
    for (const key of [
      "name",
      "image",
      "command",
      "args",
      "env",
      "envFrom",
      "volumeMounts",
      "volumeDevices",
      "lifecycle",
      "securityContext",
    ])
      assert.deepEqual(container[key], wanted[key], "unexpected builder " + key);
  }
}
