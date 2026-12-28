import { createHash } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { expect, jest, test } from "@jest/globals";
import verifyPackageMetadata from "../../../../../../src/conductor/run/package/buildkit/verify/package-metadata.mjs";

const digest = (data) => createHash("sha256").update(data).digest("hex");
const rpmLane = {
  id: "epel10-stable",
  format: "rpm",
  packageVersion: "12.0",
  distribution: "epel10",
};
const debLane = {
  id: "debian-stable",
  format: "deb",
  packageVersion: "12.0-1",
  distribution: "debian",
  suite: "bookworm",
};
const rpmFile = { name: "glusterfs.rpm", data: Buffer.from("rpm") };
const debFile = { name: "pool/glusterfs.deb", data: Buffer.from("deb") };
const debIndex = (overrides = {}) => {
  const record = {
    Package: "glusterfs",
    Version: debLane.packageVersion,
    Architecture: "amd64",
    Filename: debFile.name,
    Size: String(debFile.data.length),
    SHA256: digest(debFile.data),
    ...overrides,
  };
  return gzipSync(
    Buffer.from(
      `${Object.entries(record)
        .filter(([, value]) => value !== undefined)
        .map(([key, value]) => `${key}: ${value}`)
        .join("\n")}\n Description: package metadata fixture\n`,
    ),
  );
};
const runRpm = (stdout = "glusterfs\n12.0\n0\nx86_64\nlinux\n") =>
  jest.fn(async () => ({ stdout }));

test("verifies each RPM package against the requested version and platform", async () => {
  const run = runRpm();
  await expect(
    verifyPackageMetadata({ lane: rpmLane, root: "/candidate", files: [rpmFile], run }),
  ).resolves.toBeUndefined();
  expect(run).toHaveBeenCalledWith(
    "rpm",
    [
      "-qp",
      "--queryformat",
      "%{NAME}\n%{VERSION}\n%{RELEASE}\n%{ARCH}\n%{OS}\n",
      "/candidate/glusterfs.rpm",
    ],
    { capture: true, timeout: 30_000 },
  );
});

test("checks rolling RPM identities and rejects mismatched metadata", async () => {
  const rollingLane = { ...rpmLane, packageVersion: "2026.12.28-0.gitabcdef123456" };
  await expect(
    verifyPackageMetadata({
      lane: rollingLane,
      root: "/candidate",
      files: [rpmFile],
      run: runRpm("glusterfs-server\n2026.12.28\n0.gitabcdef123456\nx86_64\nlinux\n"),
    }),
  ).resolves.toBeUndefined();
  await expect(
    verifyPackageMetadata({ lane: rpmLane, root: "/candidate", files: [], run: runRpm() }),
  ).rejects.toThrow("no packages");
  await expect(
    verifyPackageMetadata({
      lane: { ...rpmLane, packageVersion: "bad" },
      root: "/candidate",
      files: [rpmFile],
      run: runRpm(),
    }),
  ).rejects.toThrow("version does not match");
  await expect(
    verifyPackageMetadata({
      lane: rpmLane,
      root: "/candidate",
      files: [rpmFile],
      run: runRpm("not-gluster\n12.0\n0\nx86_64\nlinux\n"),
    }),
  ).rejects.toThrow("identity does not match");
  await expect(
    verifyPackageMetadata({
      lane: rpmLane,
      root: "/candidate",
      files: [rpmFile],
      run: runRpm("\n12.0\n0\nx86_64\nlinux\n"),
    }),
  ).rejects.toThrow("identity does not match");
  await expect(
    verifyPackageMetadata({
      lane: rpmLane,
      root: "/candidate",
      files: [rpmFile],
      run: runRpm("glusterfs\n11.2\n0\nx86_64\nlinux\n"),
    }),
  ).rejects.toThrow("version does not match");
  await expect(
    verifyPackageMetadata({
      lane: rpmLane,
      root: "/candidate",
      files: [rpmFile],
      run: runRpm("glusterfs\n12.0\n0\naarch64\nlinux\n"),
    }),
  ).rejects.toThrow("platform does not match");
  await expect(
    verifyPackageMetadata({
      lane: rpmLane,
      root: "/candidate",
      files: [rpmFile],
      run: runRpm("glusterfs\n12.0\n0\nx86_64\nother\n"),
    }),
  ).rejects.toThrow("platform does not match");
});

test("verifies DEB package indexes against exact package bytes", async () => {
  const files = [debFile, { name: "dists/stable/main/binary-amd64/Packages.gz", data: debIndex() }];
  await expect(
    verifyPackageMetadata({ lane: debLane, root: "/candidate", files, run: jest.fn() }),
  ).resolves.toBeUndefined();
});

test("rejects DEB suite, index, identity, version, platform, and hash mismatches", async () => {
  const indexFile = (overrides) => ({
    name: "dists/stable/main/binary-amd64/Packages.gz",
    data: debIndex(overrides),
  });
  const check = (lane, files) =>
    verifyPackageMetadata({ lane, root: "/candidate", files, run: jest.fn() });
  await expect(check({ ...debLane, suite: "noble" }, [debFile, indexFile()])).rejects.toThrow(
    "operating system and suite",
  );
  await expect(check(debLane, [debFile])).rejects.toThrow("no amd64 repository index");
  await expect(
    check(debLane, [{ name: "dists/stable/main/binary-amd64/Packages.gz", data: gzipSync("") }]),
  ).rejects.toThrow("exact package set");
  await expect(check(debLane, [debFile, indexFile({ Package: "other" })])).rejects.toThrow(
    "identity does not match",
  );
  await expect(check(debLane, [debFile, indexFile({ Package: undefined })])).rejects.toThrow(
    "identity does not match",
  );
  await expect(check(debLane, [debFile, indexFile({ Version: "11.2-1" })])).rejects.toThrow(
    "version or architecture",
  );
  await expect(check(debLane, [debFile, indexFile({ Architecture: "arm64" })])).rejects.toThrow(
    "version or architecture",
  );
  await expect(
    check(debLane, [debFile, indexFile({ Filename: "pool/missing.deb" })]),
  ).rejects.toThrow("unsafe package path");
  await expect(check(debLane, [debFile, indexFile({ Filename: undefined })])).rejects.toThrow(
    "unsafe package path",
  );
  await expect(
    check(debLane, [
      debFile,
      {
        name: "dists/stable/main/binary-amd64/Packages.gz",
        data: gzipSync(
          Buffer.concat([gunzipSync(debIndex()), Buffer.from("\n"), gunzipSync(debIndex())]),
        ),
      },
    ]),
  ).rejects.toThrow("unsafe package path");
  await expect(check(debLane, [debFile, indexFile({ SHA256: "0".repeat(64) })])).rejects.toThrow(
    "does not match package bytes",
  );
  await expect(check(debLane, [debFile, indexFile({ Size: "999" })])).rejects.toThrow(
    "does not match package bytes",
  );
  await expect(check({ ...debLane, format: "unknown" }, [debFile])).rejects.toThrow(
    "unsupported package format",
  );
});
