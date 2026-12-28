import { expect, jest, test } from "@jest/globals";
import verifyRpmMetadata from "../../../../../../src/conductor/run/package/buildkit/verify/rpm-metadata.mjs";

const lane = { id: "epel10-stable", format: "rpm", packageVersion: "12.0", distribution: "epel10" };
const packageFile = { name: "glusterfs.rpm" };
const runRpm = (stdout = "glusterfs\n12.0\n0\nx86_64\nlinux\n") =>
  jest.fn(async () => ({ stdout }));

test("checks each RPM package against the requested version and platform", async () => {
  const run = runRpm();
  await expect(
    verifyRpmMetadata({ lane, root: "/candidate", files: [packageFile], run }),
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

test("checks rolling RPM versions", async () => {
  const rollingLane = { ...lane, packageVersion: "2026.12.28-0.gitabcdef123456" };
  await expect(
    verifyRpmMetadata({
      lane: rollingLane,
      root: "/candidate",
      files: [packageFile],
      run: runRpm("glusterfs-server\n2026.12.28\n0.gitabcdef123456\nx86_64\nlinux\n"),
    }),
  ).resolves.toBeUndefined();
});

test("rejects missing packages and invalid RPM versions", async () => {
  await expect(
    verifyRpmMetadata({ lane, root: "/candidate", files: [], run: runRpm() }),
  ).rejects.toThrow("no packages");
  await expect(
    verifyRpmMetadata({
      lane: { ...lane, packageVersion: "bad" },
      root: "/candidate",
      files: [packageFile],
      run: runRpm(),
    }),
  ).rejects.toThrow("version does not match");
});

test.each([
  ["not-gluster\n12.0\n0\nx86_64\nlinux\n", "identity does not match"],
  ["\n12.0\n0\nx86_64\nlinux\n", "identity does not match"],
  ["glusterfs\n11.2\n0\nx86_64\nlinux\n", "version does not match"],
  ["glusterfs\n12.0\n0\naarch64\nlinux\n", "platform does not match"],
  ["glusterfs\n12.0\n0\nx86_64\nother\n", "platform does not match"],
])("rejects RPM metadata mismatch", async (stdout, expected) => {
  await expect(
    verifyRpmMetadata({ lane, root: "/candidate", files: [packageFile], run: runRpm(stdout) }),
  ).rejects.toThrow(expected);
});
