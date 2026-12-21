import path from "node:path";
import { jest, test, expect } from "@jest/globals";
import createFsPromisesMock from "../test-fixtures/mocks/fs-promises.mjs";
const fs = createFsPromisesMock(jest);
jest.unstable_mockModule("node:fs/promises", () => fs.api);
const { default: rebuildCatalog } = await import("../src/rebuild-catalog.mjs");
const { METADATA_VERSION } = await import("../src/metadata/version/value.mjs");
const { default: buildPlatformData } = await import("../src/release/report/platform-data.mjs");
const record = (overrides = {}) => ({
  metadata_version: METADATA_VERSION,
  channel: "stable",
  distribution: "debian",
  version: "11.2",
  source: { commit: "abc" },
  built: "2026-08-18T04:00:00Z",
  candidate: "debian-stable-11.2",
  package: {
    format: "deb",
    distribution: "debian",
    version: "11.2-1",
  },
  ...overrides,
});
test("rebuilds package and image indexes from publication records", async () => {
  const root = await fs.api.mkdtemp("/tmp/gluster-catalog-");
  const records = path.join(root, "metadata/records/stable/debian");
  const output = path.join(root, "metadata/catalog.json");
  await fs.api.mkdir(records, {
    recursive: true,
  });
  await fs.api.writeFile(
    path.join(records, "second-package.json"),
    JSON.stringify(
      record({
        distribution: "ubuntu",
        version: "12.0",
        candidate: "ubuntu-stable-12.0",
        built: undefined,
        generated: "2026-08-19T04:00:00Z",
        package: { format: "deb", distribution: "ubuntu", version: "12.0-1" },
        image: { repository: "ghcr.io/eliware/ubuntu-gluster", digest: "sha256:ubuntu" },
      }),
    ) + "\n",
  );
  await fs.api.writeFile(path.join(records, "package.json"), JSON.stringify(record()) + "\n");
  await fs.api.writeFile(
    path.join(records, "image.json"),
    JSON.stringify(
      record({
        image: {
          repository: "ghcr.io/eliware/debian12-gluster",
          digest: "sha256:image",
        },
      }),
    ) + "\n",
  );
  await fs.api.writeFile(path.join(records, "notes.txt"), "ignored");
  await fs.api.writeFile(
    path.join(records, "incomplete.json"),
    JSON.stringify(record({ version: "" })),
  );
  await fs.api.writeFile(
    path.join(records, "last-generated.json"),
    JSON.stringify(
      record({
        distribution: "fedora",
        version: "13.0",
        candidate: "fedora-stable-13.0",
        built: undefined,
        generated: "2026-08-17T04:00:00Z",
        package: { format: "rpm", distribution: "fedora", version: "13.0-1" },
      }),
    ),
  );
  try {
    const catalog = await rebuildCatalog({
      root,
      output,
    });
    expect(catalog.stable.package.format).toBe("deb");
    expect(catalog.images).toHaveLength(2);
    expect(catalog.images.map(({ image }) => image.digest)).toEqual(
      expect.arrayContaining(["sha256:image", "sha256:ubuntu"]),
    );
    const savedCatalog = JSON.parse(await fs.api.readFile(output, "utf8"));
    expect(savedCatalog.metadata_version).toBe(METADATA_VERSION);
    expect(savedCatalog.packages.map(({ candidate }) => candidate)).toContain("debian-stable-11.2");
  } finally {
    await fs.api.rm(root, { recursive: true, force: true });
  }
});

test("rethrows metadata directory errors other than missing directories", async () => {
  const root = await fs.api.mkdtemp("/tmp/catalog-read-error-");
  const output = path.join(root, "metadata/catalog.json");
  const originalReaddir = fs.api.readdir.getMockImplementation();
  const failure = Object.assign(new Error("permission denied"), { code: "EACCES" });
  fs.api.readdir.mockImplementation(async (directory, options) => {
    const normalized = String(directory).replaceAll("\\", "/");
    if (normalized.endsWith("/metadata/records/stable")) throw failure;
    return originalReaddir(directory, options);
  });
  try {
    await expect(rebuildCatalog({ root, output })).rejects.toBe(failure);
    fs.api.readdir.mockImplementation(async (directory, options) => {
      if (String(directory).replaceAll("\\", "/").endsWith("/metadata/runs")) throw failure;
      return originalReaddir(directory, options);
    });
    await expect(rebuildCatalog({ root, output })).rejects.toBe(failure);
  } finally {
    fs.api.readdir.mockImplementation(originalReaddir);
    await fs.api.rm(root, { recursive: true, force: true });
  }
});
test("excludes image records covered by a failed target record", async () => {
  const root = await fs.api.mkdtemp("/tmp/gluster-catalog-failure-");
  const records = path.join(root, "metadata/records/preview/epel");
  const failures = path.join(root, "metadata/runs/run-1/epel10-rolling/rocky/failure");
  const output = path.join(root, "metadata/catalog.json");
  await fs.api.mkdir(records, {
    recursive: true,
  });
  await fs.api.writeFile(
    path.join(records, "aaa-generated.json"),
    JSON.stringify(
      record({
        channel: "preview",
        distribution: "ubuntu",
        version: "13.0",
        candidate: "preview-generated",
        built: undefined,
        generated: "2026-08-28T03:00:00Z",
        package: { format: "deb", distribution: "ubuntu", version: "13.0-1" },
      }),
    ),
  );
  await fs.api.mkdir(failures, {
    recursive: true,
  });
  await fs.api.writeFile(
    path.join(records, "rocky.json"),
    JSON.stringify(
      record({
        channel: "preview",
        distribution: "rocky",
        candidate: "epel10-rolling-11.2",
        image: {
          repository: "ghcr.io/eliware/rocky10-gluster",
          distribution: "rocky",
          package_candidate: "epel10-rolling-11.2",
          digest: "sha256:rocky",
        },
      }),
    ) + "\n",
  );
  await fs.api.writeFile(
    path.join(records, "centos.json"),
    JSON.stringify(
      record({
        channel: "preview",
        distribution: "centos-stream",
        candidate: "epel10-rolling-11.2",
        image: {
          repository: "ghcr.io/eliware/centos10-gluster",
          distribution: "centos-stream",
          package_candidate: "epel10-rolling-11.2",
          digest: "sha256:centos",
        },
      }),
    ) + "\n",
  );
  await fs.api.writeFile(
    path.join(records, "zzz-generated.json"),
    JSON.stringify(
      record({
        channel: "preview",
        distribution: "fedora",
        version: "14.0",
        candidate: "preview-generated-last",
        built: undefined,
        generated: "2026-08-30T03:00:00Z",
        package: { format: "rpm", distribution: "fedora", version: "14.0-1" },
      }),
    ),
  );
  await fs.api.writeFile(
    path.join(failures, "failure-record.json"),
    JSON.stringify({
      metadata_version: METADATA_VERSION,
      version: "11.2",
      source: { commit: "abc" },
      lane: "epel10-rolling",
      distribution: "rocky",
      package_candidate: "epel10-rolling-11.2",
      failed_at: "2026-08-29T02:00:00Z",
    }) + "\n",
  );
  try {
    const catalog = await rebuildCatalog({
      root,
      output,
    });
    expect(catalog.images).toHaveLength(1);
    expect(catalog.images[0].image.digest).toBe("sha256:centos");
    const reportData = buildPlatformData([
      {
        id: "epel10-rolling",
        status: "partial",
        build: {
          package_format: "rpm",
          channel: "preview",
          version: "rolling",
        },
        images: {
          "centos-stream": {
            result: {
              distribution: "centos-stream",
              image: "centos",
              digest: "sha256:centos",
            },
          },
        },
        image_failures: [
          {
            distribution: "rocky",
            error: "EPEL metadata unavailable",
          },
        ],
      },
    ]);
    expect(reportData.platforms.find(({ id }) => id === "centos-stream").images).toHaveLength(1);
    expect(reportData.platforms.find(({ id }) => id === "rocky").failures).toHaveLength(1);
  } finally {
    await fs.api.rm(root, { recursive: true, force: true });
  }
});
test("retains a successful image rebuilt after an earlier target failure", async () => {
  const root = await fs.api.mkdtemp("/tmp/gluster-catalog-retry-");
  const records = path.join(root, "metadata/records/preview/epel");
  const failures = path.join(root, "metadata/runs/run-1/epel10-rolling/rocky/failure");
  const output = path.join(root, "metadata/catalog.json");
  await fs.api.mkdir(records, {
    recursive: true,
  });
  await fs.api.mkdir(failures, {
    recursive: true,
  });
  await fs.api.writeFile(
    path.join(records, "rocky-retry.json"),
    JSON.stringify(
      record({
        channel: "preview",
        distribution: "rocky",
        version: "11.2",
        built: undefined,
        generated: "2026-08-29T03:00:00Z",
        candidate: "epel10-rolling-11.2",
        image: {
          repository: "ghcr.io/eliware/rocky10-gluster",
          distribution: "rocky",
          package_candidate: "epel10-rolling-11.2",
          digest: "sha256:rocky-retry",
        },
      }),
    ) + "\n",
  );
  const unusedFailures = path.join(root, "metadata/runs/run-1/unused");
  await fs.api.mkdir(unusedFailures, { recursive: true });
  await fs.api.writeFile(path.join(unusedFailures, "failure-record.json"), "{}\n");
  await fs.api.writeFile(path.join(failures, "notes.txt"), "ignored");
  const missingDate = path.join(root, "metadata/runs/run-1/unused-date");
  await fs.api.mkdir(missingDate, { recursive: true });
  await fs.api.writeFile(
    path.join(missingDate, "failure-record.json"),
    JSON.stringify({ lane: "unused", distribution: "unused", package_candidate: "unused" }),
  );
  await fs.api.writeFile(
    path.join(failures, "failure-record.json"),
    JSON.stringify({
      metadata_version: METADATA_VERSION,
      version: "11.2",
      source: { commit: "abc" },
      lane: "epel10-rolling",
      distribution: "rocky",
      package_candidate: "epel10-rolling-11.2",
      failed_at: "2026-08-29T02:00:00Z",
    }) + "\n",
  );
  try {
    const catalog = await rebuildCatalog({
      root,
      output,
    });
    expect(catalog.images).toHaveLength(1);
    expect(catalog.images[0].image.digest).toBe("sha256:rocky-retry");
  } finally {
    await fs.api.rm(root, { recursive: true, force: true });
  }
});
