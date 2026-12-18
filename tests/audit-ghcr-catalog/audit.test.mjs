import { afterEach, expect, jest, test } from "@jest/globals";
import path from "node:path";

const settings = {};
const env = jest.fn((name, fallback) => settings[name] ?? fallback);
const readFile = jest.fn(async () => JSON.stringify({ image: "ghcr.io/eliware/pkg:stable" }));
const run = jest.fn(async () => ({ stdout: "stable\tsha256:abc\t2026-11-27T00:00:00Z\n" }));
jest.unstable_mockModule("node:fs/promises", () => ({ readFile }));
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({
  default: (() => ({ env, run }))()["env"],
}));
jest.unstable_mockModule("../../src/lib/run.mjs", () => ({
  default: (() => ({ env, run }))()["run"],
}));
const { default: auditCatalog } = await import("../../src/audit-ghcr-catalog/audit.mjs");

afterEach(() => {
  for (const key of Object.keys(settings)) delete settings[key];
  readFile.mockClear();
  run.mockClear();
  env.mockClear();
  readFile.mockResolvedValue(JSON.stringify({ image: "ghcr.io/eliware/pkg:stable" }));
  run.mockResolvedValue({ stdout: "stable\tsha256:abc\t2026-11-27T00:00:00Z\n" });
});

test("collects GHCR tags and reports references missing from the catalog", async () => {
  const result = await auditCatalog({
    catalogFile: "/catalog.json",
    owner: "example",
    packages: ["gluster", "extras"],
    readFileImpl: async () =>
      JSON.stringify({ artifacts: [{ reference: "ghcr.io/example/gluster:stable" }] }),
    runImpl: async (_command, args) => ({
      stdout: args[1].includes("/gluster/")
        ? "stable\tsha256:one\t2026-11-01\n"
        : "latest\tsha256:two\t2026-11-02\n",
    }),
  });
  expect(result.catalogImages).toEqual(new Set(["ghcr.io/example/gluster:stable"]));
  expect(result.ghcrImages).toHaveLength(2);
  expect(result.ghcrImages[0]).toEqual({
    package: "gluster",
    tag: "stable",
    digest: "sha256:one",
    createdAt: "2026-11-01",
    reference: "ghcr.io/example/gluster:stable",
  });
  expect(result.orphans.map((image) => image.reference)).toEqual(["ghcr.io/example/extras:latest"]);
});

test("uses configured defaults and skips blank package names", async () => {
  settings.PUBLISH_ROOT = "/custom/publish";
  settings.GHCR_OWNER = "acme";
  settings.GHCR_PACKAGES = "alpha, , beta";
  const result = await auditCatalog({
    readFileImpl: readFile,
    runImpl: run,
  });
  expect(readFile).toHaveBeenCalledWith(
    path.join("/custom/publish", "metadata/catalog.json"),
    "utf8",
  );
  expect(run).toHaveBeenCalledTimes(2);
  expect(run.mock.calls.map((call) => call[1][1])).toEqual([
    "orgs/acme/packages/container/alpha/versions?per_page=100",
    "orgs/acme/packages/container/beta/versions?per_page=100",
  ]);
  expect(result.orphans).toHaveLength(2);
});

test("uses filesystem, environment, and command defaults when omitted", async () => {
  readFile.mockResolvedValueOnce(JSON.stringify({ references: [] }));
  run.mockResolvedValue({ stdout: "" });
  const result = await auditCatalog();
  expect(readFile).toHaveBeenCalledWith(
    path.join("/var/eliware/glusterfs-repository", "metadata/catalog.json"),
    "utf8",
  );
  expect(run).toHaveBeenCalledTimes(6);
  expect(env).toHaveBeenCalledWith("GHCR_OWNER", "eliware");
  expect(result.ghcrImages).toEqual([]);
  expect(result.orphans).toEqual([]);
});
