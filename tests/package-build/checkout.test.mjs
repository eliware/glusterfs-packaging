import crypto from "node:crypto";
import path from "node:path";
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
    sourceCommit: "abc",
    config: { DEB_PACKAGING_URL: "https://example.test/a.tar.xz", DEB_PACKAGING_SHA256: digest },
    readEnv: (name, fallback) =>
      ["APPLY_PATCHES", "SOURCE_PREPARED"].includes(name)
        ? name === "APPLY_PATCHES"
          ? "0"
          : "1"
        : fallback,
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
  expect(executeInteractive).not.toHaveBeenCalledWith("git", expect.any(Array));
});

test("clones from the default Gluster repository when no checkout exists", async () => {
  const archive = Buffer.from("archive");
  const digest = crypto.createHash("sha256").update(archive).digest("hex");
  const executeInteractive = jest.fn();
  const has = jest.fn(async (file) => file === path.join("/work", "debian-packaging.tar.xz"));
  const openStream = async function* () {
    yield archive;
  };
  await prepareDebSource({
    root: "/repo",
    workspace: "/work",
    sourceDir: "/work/source",
    outputDir: "/repo/output",
    sourceRef: "v1",
    config: {
      UPSTREAM_REPOSITORY: "",
      DEB_PACKAGING_URL: "https://example.test/a.tar.xz",
      DEB_PACKAGING_SHA256: digest,
    },
    readEnv: (_name, fallback) => fallback,
    has,
    execute: jest.fn(),
    executeInteractive,
    makeDirectory: jest.fn(),
    read: jest.fn(),
    openStream,
    remove: jest.fn(),
  });
  expect(executeInteractive).toHaveBeenCalledWith("git", [
    "clone",
    "--branch",
    "v1",
    "--depth",
    "1",
    "https://github.com/gluster/glusterfs.git",
    "/work/source",
  ]);
});

test("checks out the resolved source commit for a local release build", async () => {
  const archive = Buffer.from("archive");
  const digest = crypto.createHash("sha256").update(archive).digest("hex");
  const executeInteractive = jest.fn();
  const has = jest.fn(async (file) => file === path.join("/work", "debian-packaging.tar.xz"));
  const openStream = async function* () {
    yield archive;
  };
  await prepareDebSource({
    root: "/repo",
    workspace: "/work",
    sourceDir: "/work/source",
    outputDir: "/repo/output",
    sourceRef: "devel",
    sourceCommit: "abcdef123456",
    config: {
      UPSTREAM_REPOSITORY: "https://example.test/glusterfs.git",
      DEB_PACKAGING_URL: "https://example.test/a.tar.xz",
      DEB_PACKAGING_SHA256: digest,
    },
    readEnv: (_name, fallback) => fallback,
    has,
    execute: jest.fn(),
    executeInteractive,
    makeDirectory: jest.fn(),
    read: jest.fn(),
    openStream,
    remove: jest.fn(),
  });
  expect(executeInteractive).toHaveBeenCalledWith("git", [
    "clone",
    "--filter=blob:none",
    "--no-tags",
    "--no-checkout",
    "https://example.test/glusterfs.git",
    "/work/source",
  ]);
  expect(executeInteractive).toHaveBeenCalledWith("git", [
    "-C",
    "/work/source",
    "checkout",
    "--detach",
    "FETCH_HEAD",
  ]);
});

test("updates an existing checkout and downloads the packaging archive", async () => {
  const archive = Buffer.from("archive");
  const digest = crypto.createHash("sha256").update(archive).digest("hex");
  const executeInteractive = jest.fn();
  const options = {
    root: "/repo",
    workspace: "/work",
    sourceDir: "/work/source",
    outputDir: "/output",
    sourceRef: "devel",
    config: { DEB_PACKAGING_URL: "https://example.test/a.tar.xz", DEB_PACKAGING_SHA256: digest },
    readEnv: (name, fallback) =>
      name === "APPLY_PATCHES" ? "0" : name === "SOURCE_REF" ? "devel" : fallback,
    has: async (file) => file === path.join("/work/source", ".git"),
    execute: jest.fn(),
    executeInteractive,
    makeDirectory: jest.fn(),
    read: jest.fn(),
    openStream: async function* () {
      yield archive;
    },
    remove: jest.fn(),
  };
  await prepareDebSource(options);
  expect(executeInteractive).toHaveBeenCalledWith("git", [
    "-C",
    "/work/source",
    "fetch",
    "--depth",
    "1",
    "origin",
    "devel",
  ]);
  expect(executeInteractive).toHaveBeenCalledWith("git", ["-C", "/work/source", "clean", "-fdx"]);
  expect(executeInteractive).toHaveBeenCalledWith(
    "curl",
    expect.arrayContaining(["https://example.test/a.tar.xz"]),
  );
  await prepareDebSource({ ...options, sourceCommit: "abc" });
  expect(executeInteractive).toHaveBeenCalledWith("git", [
    "-C",
    "/work/source",
    "fetch",
    "--depth",
    "1",
    "origin",
    "abc",
  ]);
  await expect(prepareDebSource({ ...options, config: {} })).rejects.toThrow("DEB_PACKAGING_URL");
  await expect(
    prepareDebSource({
      ...options,
      config: { ...options.config, DEB_PACKAGING_SHA256: "wrong" },
    }),
  ).rejects.toThrow("checksum mismatch");
});
