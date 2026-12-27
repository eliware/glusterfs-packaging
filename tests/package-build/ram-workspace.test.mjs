import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import stageRamWorkspace from "../../src/package-build/ram-workspace.mjs";

function dependencies(overrides = {}) {
  return {
    format: "rpm",
    sourceCommit: "abc",
    upstream: "https://example.test/gluster.git",
    has: jest.fn(async () => true),
    makeDirectory: jest.fn(),
    copy: jest.fn(),
    execute: jest.fn(),
    read: jest.fn(async () => ({ stdout: "abc\n" })),
    ...overrides,
  };
}

test("copies a matching RPM checkout and cache into RAM without fetching", async () => {
  const options = dependencies();
  await stageRamWorkspace(options);
  expect(options.execute.mock.calls).toEqual([
    ["git", ["-C", "/checkout", "clean", "-fdx"]],
    ["rsync", ["-a", "--delete", "/checkout/", `${path.join("/workspace", "source-main")}/`]],
    ["rsync", ["-a", "/cache-disk/", `${path.join("/workspace", "ccache")}/`]],
  ]);
  expect(options.copy).not.toHaveBeenCalled();
});

test("updates a Debian checkout and copies its packaging archive", async () => {
  const options = dependencies({ format: "deb" });
  options.read.mockResolvedValue({ stdout: "old" });
  await stageRamWorkspace(options);
  expect(options.execute.mock.calls).toEqual([
    ["git", ["-C", "/checkout", "fetch", "--depth", "1", "origin", "abc"]],
    ["git", ["-C", "/checkout", "reset", "--hard", "FETCH_HEAD"]],
    ["git", ["-C", "/checkout", "clean", "-fdx"]],
    ["rsync", ["-a", "--delete", "/checkout/", `${path.join("/workspace", "source")}/`]],
    ["rsync", ["-a", "/cache-disk/", `${path.join("/workspace", "ccache")}/`]],
  ]);
  expect(options.copy).toHaveBeenCalledWith(
    path.join("/seed", "debian-packaging.tar.xz"),
    path.join("/workspace", "debian-packaging.tar.xz"),
  );
});

test("initializes a missing checkout and handles an absent archive", async () => {
  const options = dependencies({ format: "deb", has: jest.fn(async () => false) });
  await stageRamWorkspace(options);
  expect(options.execute).toHaveBeenNthCalledWith(1, "git", ["init", "/checkout"]);
  expect(options.execute).toHaveBeenNthCalledWith(2, "git", [
    "-C",
    "/checkout",
    "remote",
    "add",
    "origin",
    options.upstream,
  ]);
  expect(options.read).not.toHaveBeenCalled();
  expect(options.copy).not.toHaveBeenCalled();
});

test("rejects invalid inputs", async () => {
  await expect(stageRamWorkspace({ format: "other" })).rejects.toThrow("PACKAGE_FORMAT");
  await expect(stageRamWorkspace(dependencies({ format: "other" }))).rejects.toThrow(
    "PACKAGE_FORMAT",
  );
  await expect(stageRamWorkspace(dependencies({ sourceCommit: "" }))).rejects.toThrow(
    "SOURCE_COMMIT",
  );
});
