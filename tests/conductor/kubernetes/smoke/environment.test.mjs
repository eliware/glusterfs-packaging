import { expect, test } from "@jest/globals";
import readSmokeJobEnvironment from "../../../../src/conductor/kubernetes/smoke/environment.mjs";

const environment = {
  CONDUCTOR_SMOKE_NAMESPACE: "smoke",
  CONDUCTOR_SMOKE_PVC: "packaging",
  CONDUCTOR_WORKSPACE_PVC_SUBPATH: "staging/workspaces",
  CONDUCTOR_SMOKE_RESULT_PVC_SUBPATH: "staging/results",
  CONDUCTOR_SMOKE_FUSE_DEVICE: "devices.example.org/fuse",
  CONDUCTOR_SMOKE_NODE_SELECTOR: '{"pool":"disposable"}',
};

test("loads the required smoke Job environment", () => {
  expect(readSmokeJobEnvironment(environment)).toEqual({
    namespace: "smoke",
    pvcName: "packaging",
    workspacePvcSubPath: "staging/workspaces",
    resultPvcSubPath: "staging/results",
    fuseDeviceName: "devices.example.org/fuse",
    nodeSelector: { pool: "disposable" },
  });
});

test("rejects missing settings and invalid node selectors", () => {
  expect(() => readSmokeJobEnvironment({})).toThrow("CONDUCTOR_SMOKE_NAMESPACE is required");
  for (const name of [
    "CONDUCTOR_SMOKE_PVC",
    "CONDUCTOR_WORKSPACE_PVC_SUBPATH",
    "CONDUCTOR_SMOKE_RESULT_PVC_SUBPATH",
    "CONDUCTOR_SMOKE_FUSE_DEVICE",
  ])
    expect(() => readSmokeJobEnvironment({ ...environment, [name]: "" })).toThrow(
      `${name} is required`,
    );
  expect(
    readSmokeJobEnvironment({ ...environment, CONDUCTOR_SMOKE_NODE_SELECTOR: "{}" }).nodeSelector,
  ).toEqual({});
  expect(() =>
    readSmokeJobEnvironment({ ...environment, CONDUCTOR_SMOKE_FUSE_DEVICE: "fuse" }),
  ).toThrow("domain/resource");
  for (const value of ["[]", "{"])
    expect(() =>
      readSmokeJobEnvironment({ ...environment, CONDUCTOR_SMOKE_NODE_SELECTOR: value }),
    ).toThrow("must be a JSON object");
});
