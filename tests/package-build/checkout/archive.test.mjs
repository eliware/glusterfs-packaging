import crypto from "node:crypto";
import path from "node:path";
import { expect, jest, test } from "@jest/globals";
import extractDebArchive from "../../../src/package-build/checkout/archive.mjs";

function setup() {
  const archive = Buffer.from("archive");
  return {
    workspace: "/work",
    sourceDir: "/source",
    config: {
      DEB_PACKAGING_URL: "https://example.test/archive",
      DEB_PACKAGING_SHA256: crypto.createHash("sha256").update(archive).digest("hex"),
    },
    has: async () => false,
    executeInteractive: jest.fn(),
    remove: jest.fn(),
    openStream: async function* () {
      yield archive;
    },
  };
}

test("downloads and verifies the archive before replacing Debian files", async () => {
  const input = setup();
  const calls = [];
  input.executeInteractive.mockImplementation(async (command) => calls.push(command));
  input.remove.mockImplementation(async () => calls.push("remove"));
  await extractDebArchive(input);
  expect(calls).toEqual(["curl", "remove", "tar"]);
  expect(input.remove).toHaveBeenCalledWith(path.join("/source", "debian"), {
    recursive: true,
    force: true,
  });
  expect(input.executeInteractive).toHaveBeenLastCalledWith("tar", [
    "-xJf",
    path.join("/work", "debian-packaging.tar.xz"),
    "-C",
    "/source",
  ]);
});

test("rejects an invalid checksum before removing files", async () => {
  const input = setup();
  input.config.DEB_PACKAGING_SHA256 = "wrong";
  input.has = async () => true;
  await expect(extractDebArchive(input)).rejects.toThrow("DEB packaging archive checksum mismatch");
  expect(input.remove).not.toHaveBeenCalled();
  expect(input.executeInteractive).not.toHaveBeenCalled();
});

test("requires the archive URL and checksum", async () => {
  const input = setup();
  input.config = {};
  await expect(extractDebArchive(input)).rejects.toThrow(
    "DEB_PACKAGING_URL and DEB_PACKAGING_SHA256 are required",
  );
});
