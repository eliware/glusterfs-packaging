import { afterEach, expect, jest, test } from "@jest/globals";
import path from "node:path";

const settings = {};
const root = path.join("/", "repository");
const readEnv = jest.fn((name, fallback) => settings[name] ?? fallback);
const readFile = jest.fn(async (file) =>
  file.endsWith("catalog.json") ? "catalog bytes" : "index bytes",
);
const index = {
  directories: {
    "/": {
      entries: [
        {
          type: "file",
          href: "/package.deb",
          size: 10,
          modified: "now",
          sha256: "abc",
          package: { format: "deb" },
        },
        { type: "file", href: "/readme", size: 3, modified: "now", sha256: "def" },
        { type: "directory", href: "/nested/" },
      ],
    },
    "/empty/": {},
  },
};
const catalog = { images: [{ image: "ghcr.io/eliware/gluster:stable" }] };
const readMetadata = jest.fn(async (file) => (file.endsWith("catalog.json") ? catalog : index));
const writeMetadata = jest.fn(async () => {});
const executeInteractive = jest.fn(async () => {});
jest.unstable_mockModule("node:fs/promises", () => ({ readFile }));
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({
  default: (() => ({
    env: readEnv,
    runInteractive: executeInteractive,
  }))()["env"],
}));
jest.unstable_mockModule("../../src/lib/run-interactive.mjs", () => ({
  default: (() => ({
    env: readEnv,
    runInteractive: executeInteractive,
  }))()["runInteractive"],
}));
jest.unstable_mockModule("../../src/metadata/io/read.mjs", () => ({
  default: (() => ({ readMetadata, writeMetadata }))()["readMetadata"],
}));
jest.unstable_mockModule("../../src/metadata/io/write.mjs", () => ({
  default: (() => ({ readMetadata, writeMetadata }))()["writeMetadata"],
}));
const { default: writeReleaseManifest } = await import("../../src/write/release-manifest.mjs");

const reset = () => {
  for (const key of Object.keys(settings)) delete settings[key];
  for (const method of [readEnv, readFile, readMetadata, writeMetadata, executeInteractive])
    method.mockClear();
  readFile.mockImplementation(async (file) =>
    file.endsWith("catalog.json") ? "catalog bytes" : "index bytes",
  );
  readMetadata.mockImplementation(async (file) =>
    file.endsWith("catalog.json") ? catalog : index,
  );
  writeMetadata.mockResolvedValue(undefined);
  executeInteractive.mockResolvedValue(undefined);
};
reset();
afterEach(reset);

test("writes and signs a manifest from repository metadata", async () => {
  settings.RELEASE_MANIFEST_SIGNING_KEY = "release-key";
  settings.RELEASE_MANIFEST_PASSPHRASE_FILE = "/secret/passphrase";
  const environment = { GPG_TTY: "terminal", KEEP: "value" };
  const log = jest.fn();
  await writeReleaseManifest(root, undefined, {
    environment,
    now: () => new Date("2026-11-27T12:30:45.123Z"),
    log,
  });
  const manifestFile = path.join(root, "metadata/release-manifest.json");
  expect(writeMetadata).toHaveBeenCalledWith(
    manifestFile,
    expect.objectContaining({
      generation: "unknown",
      generated: "2026-11-27T12:30:45Z",
      artifacts: [
        expect.objectContaining({ path: "/package.deb", package: { format: "deb" } }),
        expect.objectContaining({ path: "/readme" }),
      ],
      images: catalog.images,
    }),
    expect.objectContaining({ atomic: true }),
  );
  expect(executeInteractive).toHaveBeenCalledWith(
    "gpg",
    expect.arrayContaining(["release-key", "--passphrase-file", "/secret/passphrase"]),
    { env: { KEEP: "value" } },
  );
  expect(environment.GPG_TTY).toBe("terminal");
  expect(log).toHaveBeenCalledWith("Wrote signed release manifest for generation unknown");
});

test("uses fallback signing settings and handles empty manifest collections", async () => {
  settings.APT_SIGNING_KEY = "apt-key";
  const emptyCatalog = {};
  readMetadata.mockImplementation(async (file) =>
    file.endsWith("catalog.json") ? emptyCatalog : {},
  );
  const log = jest.fn();
  await writeReleaseManifest(root, "generation-2", { log });
  expect(writeMetadata.mock.calls[0][1]).toMatchObject({
    generation: "generation-2",
    artifacts: [],
    images: [],
  });
  expect(executeInteractive.mock.calls[0][1]).toContain("apt-key");
  expect(executeInteractive.mock.calls[0][1]).not.toContain("--passphrase-file");
});

test("writes an unsigned manifest only when the unsigned mode is enabled", async () => {
  await expect(writeReleaseManifest(root, "seed", { log: jest.fn() })).rejects.toThrow(
    "set RELEASE_MANIFEST_SIGNING_KEY, RPM_SIGNING_KEY, or APT_SIGNING_KEY",
  );
  settings.RELEASE_MANIFEST_ALLOW_UNSIGNED = "1";
  const warn = jest.fn();
  await writeReleaseManifest(root, "seed", { warn, log: jest.fn() });
  expect(warn).toHaveBeenCalledWith("Writing an explicitly unsigned seed manifest");
  expect(executeInteractive).not.toHaveBeenCalled();
});

test("requires a repository root", async () => {
  await expect(writeReleaseManifest("")).rejects.toThrow("missing --root");
  expect(readFile).not.toHaveBeenCalled();
});

test("uses the module dependencies when callers omit them", async () => {
  settings.RELEASE_MANIFEST_SIGNING_KEY = "release-key";
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  await writeReleaseManifest(root, "generation-3");
  expect(readFile).toHaveBeenCalledTimes(2);
  expect(output).toHaveBeenCalledWith("Wrote signed release manifest for generation generation-3");
  output.mockRestore();
});
