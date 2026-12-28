import { expect, test } from "@jest/globals";
import createSmokePaths from "../../../src/package/smoke/paths.mjs";

test("uses local paths outside Kubernetes", () => {
  expect(createSmokePaths({})).toEqual({
    mountRoot: "/tmp/gluster-smoke",
    brickRoot: "/var/lib/gluster/smoke-brick",
  });
});

test("uses the provided process environment by default", () => {
  expect(createSmokePaths()).toEqual(createSmokePaths(process.env));
});

test("uses the mounted scratch volume inside Kubernetes", () => {
  expect(createSmokePaths({ KUBERNETES_SERVICE_HOST: "cluster" })).toEqual({
    mountRoot: "/scratch/mounts",
    brickRoot: "/scratch/bricks",
  });
});

test("honors explicit smoke paths", () => {
  expect(
    createSmokePaths({
      KUBERNETES_SERVICE_HOST: "cluster",
      SMOKE_MOUNT_ROOT: "/custom/mounts",
      SMOKE_BRICK_ROOT: "/custom/bricks",
    }),
  ).toEqual({ mountRoot: "/custom/mounts", brickRoot: "/custom/bricks" });
});
