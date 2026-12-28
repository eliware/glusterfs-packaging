import { test, expect, jest } from "@jest/globals";
import buildPackageWorkflow from "../../../src/conductor/workflow/package.mjs";

const sha = (letter) => letter.repeat(40);
const digest = `ghcr.io/eliware/glusterfs-el10-package-builder@sha256:${"d".repeat(64)}`;

function fileEntry(name, kind = "file") {
  return {
    name,
    isSymbolicLink: () => kind === "link",
    isDirectory: () => kind === "directory",
    isFile: () => kind === "file",
  };
}

function setup(overrides = {}) {
  const environment = {
    WORKFLOW_SOURCE_ROOT: "/runner/source",
    WORKFLOW_OUTPUT_DIR: "/runner/tmp/candidate",
    GITHUB_SHA: sha("a"),
    CONDUCTOR_REVISION: sha("c"),
    REQUEST_ID: "12345678-1234-4234-8234-123456789abc",
    GITHUB_RUN_ID: "42",
    GITHUB_RUN_ATTEMPT: "2",
    BUILDER_IMAGE: digest,
    BUILDKIT_HOST: "tcp://buildkit:1234",
    BUILDKIT_TLS_CA: "/certs/ca.pem",
    BUILDKIT_TLS_CERT: "/certs/cert.pem",
    BUILDKIT_TLS_KEY: "/certs/key.pem",
    BUILDKIT_TLS_SERVER_NAME: "buildkit.internal",
    LANE: "epel10-stable",
    PACKAGE_FORMAT: "rpm",
    CHANNEL: "stable",
    SOURCE_REF: "v11.2",
    SOURCE_COMMIT: sha("b"),
    GLUSTER_VERSION: "11.2",
    PACKAGE_VERSION: "11.2-1",
    TARGET_OS: "el10",
    DEB_SUITE: "",
    ...overrides.environment,
  };
  const files = new Map();
  let listing = [fileEntry("package.rpm")];
  const execute = jest.fn(async (command, args) => {
    if (command === "git") return { stdout: overrides.source || environment.CONDUCTOR_REVISION };
    if (command === "docker" && args[0] === "buildx" && args[1] === "create") {
      if (overrides.createError) throw new Error("create failed");
    }
    if (command === "docker" && args[1] === "rm" && overrides.removeError)
      throw new Error("remove failed");
    return { stdout: "" };
  });
  const executeInteractive = jest.fn(async (_command, _args, options) => {
    if (overrides.buildError) throw new Error("build failed");
    files.set(options.logFile, Buffer.from("BuildKit log"));
  });
  const read = jest.fn(async (file) => files.get(file) || Buffer.from("artifact"));
  const write = jest.fn(async (file, data) => files.set(file, Buffer.from(data)));
  const list = jest.fn(async (_root) => {
    if (typeof overrides.listing === "function") return overrides.listing(_root);
    if (overrides.listing) listing = overrides.listing;
    return listing;
  });
  const writeManifest = jest.fn(async () => {});
  const makeDirectory = jest.fn(async () => {});
  return {
    execute,
    executeInteractive,
    files,
    input: {
      environment,
      run: execute,
      runInteractive: executeInteractive,
      readFile: read,
      stat: overrides.stat === null ? null : overrides.stat || jest.fn(async () => ({ size: 10 })),
      writeFile: write,
      readdir: list,
      writeCandidateManifest: writeManifest,
      mkdir: makeDirectory,
    },
    list,
    makeDirectory,
    write,
    writeManifest,
  };
}

test("builds and records a digest-bound RPM candidate with TLS BuildKit", async () => {
  const state = setup({ stat: jest.fn(async () => ({ size: 10 })) });
  const result = await buildPackageWorkflow(state.input);
  expect(result.manifest).toMatchObject({
    request_id: state.input.environment.REQUEST_ID,
    lane: "epel10-stable",
    source_commit: sha("b"),
    workflow_revision: sha("a"),
    conductor_revision: sha("c"),
    builder_image: state.input.environment.BUILDER_IMAGE,
    run_id: "42",
    attempt: 2,
  });
  const create = state.execute.mock.calls.find(([, args]) => args[1] === "create");
  expect(create[1]).toEqual(
    expect.arrayContaining([
      "cacert=/certs/ca.pem",
      "cert=/certs/cert.pem",
      "key=/certs/key.pem",
      "servername=buildkit.internal",
      "tcp://buildkit:1234",
    ]),
  );
  expect(state.executeInteractive).toHaveBeenCalledWith(
    "docker",
    expect.arrayContaining(["buildx", "build", "--builder", "package-42-2"]),
    expect.objectContaining({ logFile: "/runner/tmp/candidate.build.log" }),
  );
  expect(state.writeManifest).toHaveBeenCalledWith({
    candidateDir: "/runner/tmp/candidate",
    packageDir: "/runner/tmp/candidate",
  });
  const bundleWrite = state.write.mock.calls.findIndex(([file]) => file.endsWith("bundle.json"));
  expect(state.writeManifest.mock.invocationCallOrder[0]).toBeLessThan(
    state.write.mock.invocationCallOrder[bundleWrite],
  );
  expect(state.execute.mock.calls.at(-1)).toEqual(["docker", ["buildx", "rm", "package-42-2"]]);
});

test("uses the filesystem stat default when no candidate entries need inspection", async () => {
  const state = setup({ listing: [], stat: null });
  await expect(buildPackageWorkflow(state.input)).resolves.toMatchObject({
    manifest: { files: [] },
  });
});

test("uses the matching Debian and Ubuntu builder references", async () => {
  for (const [target, suite, imageName] of [
    ["debian", "bookworm", "glusterfs-debian-bookworm-package-builder"],
    ["ubuntu", "noble", "glusterfs-ubuntu-noble-package-builder"],
  ]) {
    const state = setup({
      environment: {
        PACKAGE_FORMAT: "deb",
        TARGET_OS: target,
        DEB_SUITE: suite,
        BUILDKIT_TLS_SERVER_NAME: "",
        BUILDER_IMAGE: `ghcr.io/eliware/${imageName}@sha256:${"e".repeat(64)}`,
      },
    });
    await buildPackageWorkflow(state.input);
    const build = state.executeInteractive.mock.calls[0][1];
    expect(build).toContain(`PACKAGE_FORMAT=deb`);
    expect(build).toContain(`TARGET_OS=${target}`);
  }
});

test("rejects missing inputs, unsafe identities, and revision mismatches", async () => {
  const cases = [
    [{ REQUEST_ID: "../bad" }, "REQUEST_ID must be a UUID"],
    [{ GITHUB_RUN_ATTEMPT: "0" }, "positive integer"],
    [{ GITHUB_SHA: "short" }, "full commit SHAs"],
    [{ BUILDER_IMAGE: "ghcr.io/example/image@sha256:bad" }, "approved builder image"],
    [{ SOURCE_COMMIT: "short" }, "SOURCE_COMMIT must be a full commit SHA"],
    [{ BUILDKIT_TLS_CA: "" }, "BUILDKIT_TLS_CA is required"],
    [{ BUILDKIT_TLS_CERT: "" }, "BUILDKIT_TLS_CERT is required"],
    [{ BUILDKIT_TLS_KEY: "" }, "BUILDKIT_TLS_KEY is required"],
    [{ BUILDKIT_HOST: "" }, "BUILDKIT_HOST is required"],
    [{ BUILDKIT_HOST: "unix:///run/buildkit.sock" }, "remote TCP endpoint"],
    [{ PACKAGE_FORMAT: "unknown" }, "PACKAGE_FORMAT must be rpm or deb"],
    [{ PACKAGE_FORMAT: "rpm", TARGET_OS: "ubuntu" }, "RPM builds require TARGET_OS=el10"],
    [
      { PACKAGE_FORMAT: "deb", TARGET_OS: "el10" },
      "DEB builds require TARGET_OS=debian or TARGET_OS=ubuntu",
    ],
  ];
  for (const [changed, message] of cases) {
    const state = setup({ environment: changed });
    await expect(buildPackageWorkflow(state.input)).rejects.toThrow(message);
    expect(state.execute).not.toHaveBeenCalledWith("docker", expect.any(Array));
  }
  const mismatch = setup({ source: sha("e") });
  await expect(buildPackageWorkflow(mismatch.input)).rejects.toThrow(
    "checked out conductor revision does not match",
  );
});

test("rejects unreadable BuildKit TLS files before creating a builder", async () => {
  const state = setup();
  state.input.readFile = async (file) => {
    if (file === "/certs/key.pem") throw new Error("missing key");
    return Buffer.from("readable");
  };
  await expect(buildPackageWorkflow(state.input)).rejects.toThrow(
    "BUILDKIT_TLS_KEY must point to a readable file",
  );
  expect(state.execute).not.toHaveBeenCalledWith("docker", expect.any(Array));
});

test("uses the process environment when no workflow runtime is supplied", async () => {
  const oldValue = process.env.WORKFLOW_SOURCE_ROOT;
  delete process.env.WORKFLOW_SOURCE_ROOT;
  try {
    await expect(buildPackageWorkflow()).rejects.toThrow("WORKFLOW_SOURCE_ROOT is required");
  } finally {
    if (oldValue) process.env.WORKFLOW_SOURCE_ROOT = oldValue;
  }
});

test("cleans up Buildx after a build failure and skips cleanup after create failure", async () => {
  const buildFailure = setup({ buildError: true });
  await expect(buildPackageWorkflow(buildFailure.input)).rejects.toThrow("build failed");
  expect(buildFailure.execute.mock.calls.at(-1)).toEqual([
    "docker",
    ["buildx", "rm", "package-42-2"],
  ]);
  const createFailure = setup({ createError: true });
  await expect(buildPackageWorkflow(createFailure.input)).rejects.toThrow("create failed");
  expect(createFailure.execute).not.toHaveBeenCalledWith("docker", [
    "buildx",
    "rm",
    "package-42-2",
  ]);
  const cleanupFailure = setup({ removeError: true });
  await expect(buildPackageWorkflow(cleanupFailure.input)).rejects.toThrow(
    "could not remove the temporary Buildx builder",
  );
  const buildAndCleanupFailure = setup({ buildError: true, removeError: true });
  await expect(buildPackageWorkflow(buildAndCleanupFailure.input)).rejects.toMatchObject({
    message: "package build and Buildx cleanup both failed",
    errors: [expect.objectContaining({ message: "build failed" }), expect.any(Error)],
  });
});

test("rejects links and special files in the candidate output", async () => {
  const link = setup({ listing: [fileEntry("link", "link")] });
  await expect(buildPackageWorkflow(link.input)).rejects.toThrow("symbolic link");
  const directory = setup({
    listing: (root) =>
      root === "/runner/tmp/candidate"
        ? [fileEntry("nested", "directory")]
        : [fileEntry("package.rpm", "file")],
  });
  await buildPackageWorkflow(directory.input);
  expect(directory.list).toHaveBeenCalledTimes(2);
  const special = setup({ listing: [{ ...fileEntry("fifo"), isFile: () => false }] });
  await expect(buildPackageWorkflow(special.input)).rejects.toThrow("special file");
});
