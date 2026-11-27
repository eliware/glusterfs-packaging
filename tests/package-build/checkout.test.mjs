import crypto from "node:crypto";
import { expect, jest, test } from "@jest/globals";
import prepareDebSource from "../../src/package-build/checkout.mjs";

test("unpacks a verified Debian archive into an existing source checkout", async () => {
  const archive = Buffer.from("archive");
  const digest = crypto.createHash("sha256").update(archive).digest("hex");
  const makeDirectory = jest.fn();
  const executeInteractive = jest.fn();
  const remove = jest.fn();
  const has = jest.fn(async () => true);
  const openStream = async function* () {
    yield archive;
  };
  await prepareDebSource({
    root: "/repo",
    workspace: "/work",
    sourceDir: "/work/source",
    outputDir: "/repo/output",
    sourceRef: "v1",
    config: { DEB_PACKAGING_URL: "https://example.test/a.tar.xz", DEB_PACKAGING_SHA256: digest },
    readEnv: (name, fallback) => (name === "APPLY_PATCHES" ? "0" : fallback),
    has,
    execute: jest.fn(),
    executeInteractive,
    makeDirectory,
    read: jest.fn(),
    openStream,
    remove,
  });
  expect(makeDirectory).toHaveBeenCalledTimes(3);
  expect(remove).toHaveBeenCalledWith(expect.stringContaining("debian"), {
    recursive: true,
    force: true,
  });
  expect(executeInteractive).toHaveBeenCalledWith("tar", [
    "-xJf",
    expect.any(String),
    "-C",
    "/work/source",
  ]);
});
