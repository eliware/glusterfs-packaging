import { afterEach, expect, jest, test } from "@jest/globals";
import path from "node:path";

const settings = { RPM_SIGNING_KEY: "rpm-key" };
const exists = jest.fn(async () => false);
const run = jest.fn(async () => ({ stdout: "public key" }));
const interactive = jest.fn(async () => {});
const writeFile = jest.fn(async () => {});
const refresh = jest.fn(async () => {});
jest.unstable_mockModule("../../src/lib/values.mjs", () => ({
  repoRoot: (() => ({
    env: (key, fallback = "") => settings[key] || fallback,
    exists,
    repoRoot: "/repo",
    run,
    runInteractive: interactive,
  }))()["repoRoot"],
}));
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({
  default: (() => ({
    env: (key, fallback = "") => settings[key] || fallback,
    exists,
    repoRoot: "/repo",
    run,
    runInteractive: interactive,
  }))()["env"],
}));
jest.unstable_mockModule("../../src/lib/exists.mjs", () => ({
  default: (() => ({
    env: (key, fallback = "") => settings[key] || fallback,
    exists,
    repoRoot: "/repo",
    run,
    runInteractive: interactive,
  }))()["exists"],
}));
jest.unstable_mockModule("../../src/lib/run.mjs", () => ({
  default: (() => ({
    env: (key, fallback = "") => settings[key] || fallback,
    exists,
    repoRoot: "/repo",
    run,
    runInteractive: interactive,
  }))()["run"],
}));
jest.unstable_mockModule("../../src/lib/run-interactive.mjs", () => ({
  default: (() => ({
    env: (key, fallback = "") => settings[key] || fallback,
    exists,
    repoRoot: "/repo",
    run,
    runInteractive: interactive,
  }))()["runInteractive"],
}));
jest.unstable_mockModule("node:fs/promises", () => ({
  writeFile,
  readdir: async () => ["glusterfs-selinux-1.noarch.rpm"],
}));
jest.unstable_mockModule("../../src/candidate-readiness/write.mjs", () => ({ default: refresh }));
const { default: signCandidate } = await import("../../src/sign/package-candidate.mjs");
const candidate = {
  candidateRoot: "/candidate",
  packageDir: "/candidate/rpm",
  format: "rpm",
  version: "11.2",
};
afterEach(() => {
  settings.RPM_SIGNING_KEY = "rpm-key";
  delete settings.APT_SIGNING_KEY;
  exists.mockReset().mockResolvedValue(false);
  run.mockReset().mockResolvedValue({ stdout: "public key" });
  interactive.mockClear();
  writeFile.mockClear();
  refresh.mockClear();
});

test("signs RPM candidates and refreshes their manifest", async () => {
  await expect(signCandidate(candidate)).resolves.toBe(true);
  expect(interactive).toHaveBeenCalledWith("rpm", [
    "--import",
    path.join("/candidate/rpm", "RPM-GPG-KEY-ELIWARE-GLUSTER"),
  ]);
  expect(interactive).toHaveBeenCalledWith("node", [
    path.join("/repo", "bin/sign-repository.mjs"),
    "/candidate/rpm",
    path.join("/candidate", "rpm-stable"),
  ]);
  expect(refresh).toHaveBeenCalledWith({
    candidateDir: "/candidate",
    packageDir: "/candidate/rpm",
  });
  expect(writeFile).toHaveBeenLastCalledWith(path.join("/candidate", ".packages-signed"), "rpm\n");
});

test("skips signed candidates and rejects missing keys or unsupported formats", async () => {
  exists.mockResolvedValue(true);
  await expect(signCandidate(candidate)).resolves.toBe(false);
  exists.mockResolvedValue(false);
  settings.RPM_SIGNING_KEY = "";
  await expect(signCandidate(candidate)).rejects.toThrow("signing key is required");
  settings.RPM_SIGNING_KEY = "rpm-key";
  run.mockResolvedValue({ stdout: "" });
  await expect(signCandidate(candidate)).rejects.toThrow("could not export");
  run.mockResolvedValue({ stdout: "key" });
  await expect(signCandidate({ ...candidate, format: "other" })).rejects.toThrow(
    "unsupported package format",
  );
});

test("signs flat build exports in place", async () => {
  run.mockResolvedValue({ stdout: "Signature test: OK" });
  await signCandidate({ ...candidate, packageDir: "/candidate" });
  expect(interactive).toHaveBeenCalledWith("createrepo_c", ["--update", "/candidate"]);
});

test("uses a private RPM key database for both import and verification", async () => {
  const before = process.env.GNUPGHOME;
  try {
    process.env.GNUPGHOME = "/run/signing/gnupg";
    run.mockResolvedValue({ stdout: "Signature test: OK" });
    await signCandidate({ ...candidate, packageDir: "/candidate" });
    expect(interactive).toHaveBeenCalledWith("rpm", [
      "--dbpath",
      "/run/signing/rpmdb",
      "--import",
      "/candidate/RPM-GPG-KEY-ELIWARE-GLUSTER",
    ]);
    expect(run).toHaveBeenCalledWith(
      "rpm",
      [
        "--dbpath",
        "/run/signing/rpmdb",
        "--checksig",
        "--verbose",
        "glusterfs-selinux-1.noarch.rpm",
      ],
      expect.any(Object),
    );
  } finally {
    if (before === undefined) delete process.env.GNUPGHOME;
    else process.env.GNUPGHOME = before;
  }
});
