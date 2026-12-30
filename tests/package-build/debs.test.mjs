import { createHash } from "node:crypto";
import path from "node:path";
import { test, expect, jest } from "@jest/globals";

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
jest.unstable_mockModule("../../src/lib/values.mjs", () => ({
  repoRoot: (() => ({
    env: defaultEnv,
    exists: defaultExists,
    parseEnvFile: jest.fn(async () => defaultConfig),
    repoRoot: "/repo",
    run: defaultRun,
    runInteractive: defaultRunInteractive,
  }))()["repoRoot"],
}));
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({
  default: (() => ({
    env: defaultEnv,
    exists: defaultExists,
    parseEnvFile: jest.fn(async () => defaultConfig),
    repoRoot: "/repo",
    run: defaultRun,
    runInteractive: defaultRunInteractive,
  }))()["env"],
}));
jest.unstable_mockModule("../../src/lib/exists.mjs", () => ({
  default: (() => ({
    env: defaultEnv,
    exists: defaultExists,
    parseEnvFile: jest.fn(async () => defaultConfig),
    repoRoot: "/repo",
    run: defaultRun,
    runInteractive: defaultRunInteractive,
  }))()["exists"],
}));
jest.unstable_mockModule("../../src/lib/run.mjs", () => ({
  default: (() => ({
    env: defaultEnv,
    exists: defaultExists,
    parseEnvFile: jest.fn(async () => defaultConfig),
    repoRoot: "/repo",
    run: defaultRun,
    runInteractive: defaultRunInteractive,
  }))()["run"],
}));
jest.unstable_mockModule("../../src/lib/run-interactive.mjs", () => ({
  default: (() => ({
    env: defaultEnv,
    exists: defaultExists,
    parseEnvFile: jest.fn(async () => defaultConfig),
    repoRoot: "/repo",
    run: defaultRun,
    runInteractive: defaultRunInteractive,
  }))()["runInteractive"],
}));
jest.unstable_mockModule("../../src/lib/parse-env-file.mjs", () => ({
  default: (() => ({
    env: defaultEnv,
    exists: defaultExists,
    parseEnvFile: jest.fn(async () => defaultConfig),
    repoRoot: "/repo",
    run: defaultRun,
    runInteractive: defaultRunInteractive,
  }))()["parseEnvFile"],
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

test("builds Ubuntu packages through the source adjustment workflow", async () => {
  const source = path.join("/workspaces/ubuntu-noble", "source");
  const sourceGit = path.join(source, ".git");
  const archivePath = path.join("/workspaces/ubuntu-noble", "debian-packaging.tar.xz");
  const { dependencies, environment } = setup({
    config: { TARGET_OS: "ubuntu", DEB_SUITE: "noble", GLUSTER_VERSION: "", GLUSTER_TAG: "" },
    present: [sourceGit, archivePath],
  });
  environment.SOURCE_REF = "vrolling";
  await buildDebs(dependencies);
  expect(dependencies.runInteractive).toHaveBeenCalledWith(
    "dpkg-buildpackage",
    expect.any(Array),
    expect.any(Object),
  );
  expect(dependencies.runInteractive).toHaveBeenCalledWith("git", ["-C", source, "clean", "-fdx"]);
});

test("rejects bad archives and empty package output", async () => {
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

test("rejects missing archive settings", async () => {
  const noUrl = setup({ config: { DEB_PACKAGING_URL: "" } });
  await expect(buildDebs(noUrl.dependencies)).rejects.toThrow(
    "DEB_PACKAGING_URL and DEB_PACKAGING_SHA256 are required",
  );
});

test.each([
  ["debian", "bookworm"],
  ["ubuntu", "noble"],
])(
  "checks %s dependencies before compilation without installing packages",
  async (target, suite) => {
    const { dependencies } = setup({ config: { TARGET_OS: target, DEB_SUITE: suite } });
    await buildDebs(dependencies);
    const commands = dependencies.runInteractive.mock.calls.map(([command]) => command);
    expect(commands).not.toContain("apt-get");
    expect(commands).not.toContain("mk-build-deps");
    expect(dependencies.runInteractive).toHaveBeenCalledWith(
      "dpkg-checkbuilddeps",
      ["debian/control"],
      { cwd: "/workspaces/" + target + "-" + suite + "/source" },
    );
    expect(commands.indexOf("dpkg-checkbuilddeps")).toBeLessThan(
      commands.indexOf("dpkg-buildpackage"),
    );
  },
);

test("stops before compilation or export when a build dependency is missing", async () => {
  const { dependencies } = setup();
  dependencies.runInteractive.mockImplementation(async (command) => {
    if (command === "dpkg-checkbuilddeps") throw new Error("Unmet build dependencies: libaio-dev");
  });
  await expect(buildDebs(dependencies)).rejects.toThrow("Unmet build dependencies: libaio-dev");
  expect(dependencies.runInteractive.mock.calls.map(([command]) => command)).not.toContain(
    "dpkg-buildpackage",
  );
  expect(dependencies.copyFile).not.toHaveBeenCalled();
});
