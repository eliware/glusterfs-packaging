import { expect, jest, test } from "@jest/globals";
import prepareDebChangelog from "../../../src/package-build/debs/prepare-changelog.mjs";

test("prepares the source changelog with the configured package version", async () => {
  const read = jest.fn(async () => "glusterfs (old) stable; urgency=medium\n");
  const write = jest.fn(async () => {});
  await prepareDebChangelog({
    sourceDir: "/source",
    config: { DEB_PACKAGE_VERSION: "27.0.0-1" },
    readEnv: (name, fallback) => (name === "DEB_PACKAGE_VERSION" ? fallback : ""),
    read,
    write,
  });
  expect(read).toHaveBeenCalledWith("/source/debian/changelog", "utf8");
  expect(write.mock.calls[0][0]).toBe("/source/debian/changelog");
  expect(write.mock.calls[0][1]).toContain("glusterfs (27.0.0-1)");
});
