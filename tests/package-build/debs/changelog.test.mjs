import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import updateDebChangelog from "../../../src/package-build/debs/changelog.mjs";

test("updates the Debian package version in its changelog", async () => {
  const read = jest.fn(async () => "glusterfs (old-version) unstable; urgency=medium\n");
  const write = jest.fn(async () => {});
  await updateDebChangelog({ sourceDir: "/source", packageVersion: "16.0.0-1", read, write });
  expect(read).toHaveBeenCalledWith(path.join("/source", "debian/changelog"), "utf8");
  expect(write).toHaveBeenCalledWith(
    path.join("/source", "debian/changelog"),
    "glusterfs (16.0.0-1) unstable; urgency=medium\n",
  );
});

test("rejects a changelog without a GlusterFS version header", async () => {
  await expect(
    updateDebChangelog({
      sourceDir: "/source",
      packageVersion: "16.0.0-1",
      read: async () => "not a GlusterFS changelog\n",
      write: jest.fn(),
    }),
  ).rejects.toThrow("no GlusterFS package version header");
});

test("rejects a changelog without a GlusterFS version header", async () => {
  await expect(
    updateDebChangelog({
      sourceDir: "/source",
      packageVersion: "16.0.0-1",
      read: async () => "not a GlusterFS changelog\n",
      write: jest.fn(),
    }),
  ).rejects.toThrow("no GlusterFS package version header");
});
