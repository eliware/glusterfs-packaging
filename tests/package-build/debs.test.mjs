import { createHash } from "node:crypto";
import path from "node:path";
import { test, expect, jest } from "@jest/globals";
import pythonPatchAction from "../../src/python-patch.mjs";

const archive = Buffer.from("debian archive");
const checksum = createHash("sha256").update(archive).digest("hex");
const defaultConfig = {
  TARGET_OS: "debian",
  DEB_SUITE: "bookworm",
  TARGET_ARCH: "amd64",
  GLUSTER_VERSION: "15.2.0",
  GLUSTER_TAG: "v15.2.0",
  DEB_PACKAGING_URL: "https://example.test/debian.tar.xz",
  DEB_PACKAGING_SHA256: checksum,
  DEB_PACKAGE_VERSION: "15.2.0-1",
  UPSTREAM_REPOSITORY: "https://example.test/glusterfs.git",
};
const defaultEnv = jest.fn((name, fallback = "") => process.env[name] ?? fallback);
const defaultExists = jest.fn(async () => false);
const defaultRun = jest.fn(async (command) =>
  command === "nproc" ? { stdout: "4" } : { stdout: "" },
);
const defaultRunInteractive = jest.fn(async () => {});
const defaultFs = {
  copyFile: jest.fn(async () => {}),
  mkdir: jest.fn(async () => {}),
  readFile: jest.fn(async (file) =>
    file.endsWith(path.join("debian", "changelog")) ? "glusterfs (old)\n" : "",
  ),
  readdir: jest.fn(async () => ["glusterfs.deb"]),
  rm: jest.fn(async () => {}),
  writeFile: jest.fn(async () => {}),
};
jest.unstable_mockModule("node:fs/promises", () => defaultFs);
jest.unstable_mockModule("node:fs", () => ({
  createReadStream: () =>
    (async function* () {
      yield archive;
    })(),
}));
jest.unstable_mockModule("../../src/lib.mjs", () => ({
  env: defaultEnv,
  exists: defaultExists,
  parseEnvFile: jest.fn(async () => defaultConfig),
  repoRoot: "/repo",
  run: defaultRun,
  runInteractive: defaultRunInteractive,
}));
const { default: buildDebs } = await import("../../src/package-build/debs.mjs");
const setup = (overrides = {}) => {
  const calls = [];
  const config = {
    TARGET_OS: "debian",
    DEB_SUITE: "bookworm",
    TARGET_ARCH: "amd64",
    GLUSTER_VERSION: "15.2.0",
    GLUSTER_TAG: "v15.2.0",
    DEB_PACKAGING_URL: "https://example.test/debian.tar.xz",
    DEB_PACKAGING_SHA256: checksum,
    DEB_PACKAGE_VERSION: "15.2.0-1",
    UPSTREAM_REPOSITORY: "https://example.test/glusterfs.git",
  };
  const environment = {};
  const dependencies = {
    environment,
    repoRoot: "/repo",
    env: jest.fn((name, fallback = "") => environment[name] ?? fallback),
    parseEnvFile: jest.fn(async () => ({ ...config, ...overrides.config })),
    exists: jest.fn(async (file) => overrides.present?.includes(file) || false),
    run: jest.fn(async (command) => (command === "nproc" ? { stdout: "4" } : { stdout: "" })),
    runInteractive: jest.fn(async (...args) => calls.push(["runInteractive", ...args])),
    mkdir: jest.fn(async (...args) => calls.push(["mkdir", ...args])),
    readFile: jest.fn(async (file) => {
      if (file.endsWith(path.join("debian", "changelog"))) return "glusterfs (old)\n";
      if (overrides.reads && file in overrides.reads) return overrides.reads[file];
      return "";
    }),
    readdir: jest.fn(async () => ["glusterfs.deb", "notes.txt"]),
    rm: jest.fn(async (...args) => calls.push(["rm", ...args])),
    writeFile: jest.fn(async (...args) => calls.push(["writeFile", ...args])),
    copyFile: jest.fn(async (...args) => calls.push(["copyFile", ...args])),
    createReadStream: jest.fn(() =>
      (async function* () {
        yield archive;
      })(),
    ),
    log: jest.fn(),
    ...overrides.dependencies,
  };
  return { calls, config, dependencies, environment };
};

test("builds Debian packages from a verified archive", async () => {
  const { calls, dependencies } = setup();
  await buildDebs(dependencies);
  expect(dependencies.run).toHaveBeenCalledWith("which", ["dpkg-buildpackage"]);
  expect(dependencies.runInteractive).toHaveBeenCalledWith("git", [
    "clone",
    "--branch",
    "v15.2.0",
    "--depth",
    "1",
    "https://example.test/glusterfs.git",
    path.join("/workspaces/debian-bookworm", "source"),
  ]);
  expect(calls.some(([kind]) => kind === "copyFile")).toBe(true);
  expect(dependencies.log).toHaveBeenCalledWith(
    expect.stringContaining("Built 1 debian/bookworm DEB packages"),
  );
});

test("updates Ubuntu packaging patches and package dependencies", async () => {
  const source = path.join("/workspaces/ubuntu-noble", "source");
  const patchSeries = path.join(source, "debian/patches/series");
  const completion = path.join(source, "extras/command-completion/gluster.bash");
  const shellOne = path.join(source, "tools/gfind_missing_files/gfid_to_path.sh");
  const shellTwo = path.join(source, "tools/gfind_missing_files/gfind_missing_files.sh");
  const patchFile = path.join("/repo", "patches/python312-version-detection.patch");
  const series = "05-remove-hashbang.diff\n08-bash-term-in-posix-shell.diff\n";
  const { calls, dependencies, environment } = setup({
    config: { TARGET_OS: "ubuntu", DEB_SUITE: "noble" },
    present: [patchFile, patchSeries, completion, shellOne, shellTwo],
    reads: {
      [patchSeries]: series,
      [completion]: "#!/bin/bash\n\necho ready\n",
      [shellOne]: "#!/bin/bash\necho one\n",
      [shellTwo]: "#!/bin/sh\necho two\n",
      [path.join(source, "debian/control")]: "Depends: libaio1\n",
      [path.join(source, "debian/changelog")]: "glusterfs (old)\n",
      [path.join(source, "contrib/aclocal/python.m4")]: "sys.version[[:3]]",
    },
  });
  environment.SOURCE_REF = "vrolling";
  const sourceGit = path.join(source, ".git");
  const archivePath = path.join("/workspaces/ubuntu-noble", "debian-packaging.tar.xz");
  const patchPresent = new Set([
    sourceGit,
    archivePath,
    patchFile,
    patchSeries,
    completion,
    shellOne,
    shellTwo,
    path.join(source, "contrib/aclocal/python.m4"),
  ]);
  dependencies.exists.mockImplementation(async (file) => patchPresent.has(file));
  await buildDebs(dependencies);
  expect(calls).toContainEqual(["writeFile", completion, "echo ready\n"]);
  expect(calls.some((call) => call[1] === path.join(source, "debian/shlibs.local"))).toBe(true);
  expect(calls.some((call) => call[1] === shellTwo && call[2].includes("#!/bin/bash"))).toBe(true);
  expect(dependencies.runInteractive).toHaveBeenCalledWith("git", ["-C", source, "clean", "-fdx"]);
  expect(pythonPatchAction("sys.version[[:3]]")).toBe("apply");
});

test("rejects missing configuration, bad archives, and empty package output", async () => {
  const missing = setup({ config: { TARGET_OS: "", DEB_SUITE: "" } });
  await expect(buildDebs(missing.dependencies)).rejects.toThrow(
    "TARGET_OS and DEB_SUITE are required",
  );
  const badHash = setup({ config: { DEB_PACKAGING_SHA256: "wrong" } });
  await expect(buildDebs(badHash.dependencies)).rejects.toThrow("checksum mismatch");
  const empty = setup({ dependencies: { readdir: jest.fn(async () => []) } });
  await expect(buildDebs(empty.dependencies)).rejects.toThrow("no DEBs were produced");
});

test("uses existing archives and checkouts without fetching a source ref", async () => {
  const workspace = "/workspaces/debian-bookworm";
  const source = path.join(workspace, "source");
  const archivePath = path.join(workspace, "debian-packaging.tar.xz");
  const { dependencies } = setup({
    present: [
      path.join(source, ".git"),
      archivePath,
      path.join("/repo", "patches/python312-version-detection.patch"),
    ],
    config: { UPSTREAM_REPOSITORY: "" },
  });
  await buildDebs(dependencies);
  expect(dependencies.runInteractive).not.toHaveBeenCalledWith(
    "git",
    expect.arrayContaining(["fetch"]),
  );
  expect(dependencies.runInteractive).not.toHaveBeenCalledWith("curl", expect.any(Array));
});

test("uses default build dependencies", async () => {
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  await buildDebs();
  expect(defaultRun).toHaveBeenCalledWith("which", ["sha256sum"]);
  output.mockRestore();
});

test("rejects an unexpected Python macro and missing archive settings", async () => {
  const source = path.join("/workspaces/debian-bookworm", "source");
  const patchFile = path.join("/repo", "patches/python312-version-detection.patch");
  const macroFile = path.join(source, "contrib/aclocal/python.m4");
  const badPatch = setup({
    present: [patchFile, macroFile],
    reads: { [macroFile]: "unexpected python macro" },
  });
  await expect(buildDebs(badPatch.dependencies)).rejects.toThrow(
    "patch target has unexpected contents",
  );
  const noUrl = setup({ config: { DEB_PACKAGING_URL: "" } });
  await expect(buildDebs(noUrl.dependencies)).rejects.toThrow(
    "DEB_PACKAGING_URL and DEB_PACKAGING_SHA256 are required",
  );
});

test("skips an already updated Python macro without altering the source", async () => {
  const source = path.join("/workspaces/debian-bookworm", "source");
  const patchFile = path.join("/repo", "patches/python312-version-detection.patch");
  const macroFile = path.join(source, "contrib/aclocal/python.m4");
  const ready = setup({
    present: [patchFile, macroFile],
    reads: { [macroFile]: "sys.version[[:4]]" },
  });
  await buildDebs(ready.dependencies);
  expect(ready.dependencies.run).not.toHaveBeenCalledWith(
    "git",
    expect.arrayContaining(["apply", "--check"]),
  );
});

test("keeps already corrected Ubuntu patches and existing shlibs overrides", async () => {
  const workspace = "/workspaces/ubuntu-noble";
  const source = path.join(workspace, "source");
  const archivePath = path.join(workspace, "debian-packaging.tar.xz");
  const patchSeries = path.join(source, "debian/patches/series");
  const completion = path.join(source, "extras/command-completion/gluster.bash");
  const shellFiles = [
    path.join(source, "tools/gfind_missing_files/gfid_to_path.sh"),
    path.join(source, "tools/gfind_missing_files/gfind_missing_files.sh"),
  ];
  const shlibs = path.join(source, "debian/shlibs.local");
  const series = "05-remove-hashbang.diff\n08-bash-term-in-posix-shell.diff\n";
  const completionText = "echo ready\n";
  const override = "libaio 1 libaio1t64 (>= 0.3.93)\n";
  const present = [archivePath, patchSeries, completion, ...shellFiles, shlibs];
  const { calls, dependencies } = setup({
    config: {
      TARGET_OS: "ubuntu",
      DEB_SUITE: "noble",
      GLUSTER_VERSION: "",
      GLUSTER_TAG: "",
      UPSTREAM_REPOSITORY: "",
    },
    present,
    reads: {
      [patchSeries]: series,
      [completion]: completionText,
      [shellFiles[0]]: "#!/bin/bash\necho one\n",
      [shellFiles[1]]: "#!/bin/bash\necho two\n",
      [path.join(source, "debian/control")]: "Depends: libaio1t64\n",
      [shlibs]: override,
      [path.join(source, "debian/changelog")]: "glusterfs (old)\n",
    },
  });
  dependencies.exists.mockImplementation(async (file) => present.includes(file));
  await buildDebs(dependencies);
  expect(dependencies.runInteractive).toHaveBeenCalledWith("git", [
    "clone",
    "--branch",
    "v11.2",
    "--depth",
    "1",
    "https://github.com/gluster/glusterfs.git",
    path.join(workspace, "source"),
  ]);
  expect(calls).not.toContainEqual(["writeFile", completion, expect.any(String)]);
  expect(calls).not.toContainEqual(["writeFile", shlibs, expect.any(String)]);
  expect(
    calls.some(
      ([kind, file]) =>
        kind === "mkdir" &&
        file === path.join("/repo", "artifacts", "ubuntu", "noble", "amd64", "11.2"),
    ),
  ).toBe(true);
  const historical = setup({
    config: { TARGET_OS: "ubuntu", DEB_SUITE: "noble" },
    present,
    reads: {
      [patchSeries]: series,
      [completion]: "if pidof glusterd; then\n  echo ready\nfi\n",
      [shellFiles[0]]: "#!/bin/bash\necho one\n",
      [shellFiles[1]]: "#!/bin/bash\necho two\n",
      [path.join(source, "debian/control")]: "Depends: libaio1t64\n",
      [shlibs]: "existing setting",
      [path.join(source, "debian/changelog")]: "glusterfs (old)\n",
    },
  });
  historical.dependencies.exists.mockImplementation(async (file) => present.includes(file));
  await buildDebs(historical.dependencies);
  expect(historical.calls).toContainEqual([
    "writeFile",
    shlibs,
    "existing setting\nlibaio 1 libaio1t64 (>= 0.3.93)\n",
  ]);
});
