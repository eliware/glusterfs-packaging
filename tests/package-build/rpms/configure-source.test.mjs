import { jest, test, expect } from "@jest/globals";

jest.spyOn(console, "log").mockImplementation(() => {});
import configureRpmSource from "../../../src/package-build/rpms/configure-source.mjs";

const inputs = {
  sourceRevision: "rev-1",
  configureOptions: ["--enable-lto"],
  packageVersion: "",
  applyPatches: "1",
};
const create = (overrides = {}) => {
  const calls = [];
  const stamp = JSON.stringify(inputs);
  const options = {
    commandExists: jest.fn(async () => true),
    config: { CONFIGURE_OPTIONS: "--enable-lto" },
    copyFile: jest.fn(async (...args) => calls.push(["copy", ...args])),
    env: (name, fallback) =>
      name === "PACKAGE_VERSION_OVERRIDE" ? "" : name === "APPLY_PATCHES" ? "1" : fallback,
    exists: jest.fn(
      async (file) => String(file).endsWith("configure") || String(file).endsWith("Makefile.in"),
    ),
    mkdir: jest.fn(async () => {}),
    packageVersionOverride: null,
    readFile: jest.fn(async (file) => {
      if (String(file).endsWith("configure-inputs.json"))
        throw Object.assign(new Error("missing"), { code: "ENOENT" });
      if (String(file).endsWith("Makefile")) return "PACKAGE_VERSION = 1.2\nPACKAGE_RELEASE = 0\n";
      return 'lt_cv_sys_global_symbol_to_cdecl="$SED -n"\\\n$lt_cdecl_hook\nremaining\n';
    }),
    rm: jest.fn(async () => {}),
    run: jest.fn(async () => ({ stdout: "rev-1" })),
    runInteractive: jest.fn(async (...args) => calls.push(["run", ...args])),
    sourceDir: "/source",
    writeFile: jest.fn(async (...args) => calls.push(["write", ...args])),
    ...overrides,
  };
  return { calls, options, stamp };
};

test("reuses a matching configured workspace", async () => {
  const { options, stamp } = create();
  options.readFile.mockResolvedValue(`${stamp}\n`);
  options.exists.mockResolvedValue(true);
  await expect(configureRpmSource(options)).resolves.toMatchObject({
    configureOptions: ["--enable-lto"],
  });
  expect(options.runInteractive).not.toHaveBeenCalled();
});

test("runs generated configure and fixes the EL10 symbol assignment", async () => {
  const { options } = create();
  await configureRpmSource(options);
  expect(options.runInteractive).toHaveBeenCalledWith(
    "./configure",
    ["--enable-lto"],
    expect.any(Object),
  );
  expect(options.writeFile).toHaveBeenCalledWith(
    "/source/configure",
    expect.stringContaining("extern int"),
  );
});

test("runs autogen and restores the upstream configure file", async () => {
  const { calls, options } = create({
    exists: jest.fn(async (file) => String(file).endsWith("configure")),
  });
  await configureRpmSource(options);
  expect(options.runInteractive).toHaveBeenCalledWith("./autogen.sh", [], expect.any(Object));
  expect(calls.filter(([kind]) => kind === "copy")).toHaveLength(2);
});

test("runs autogen when the source has no preserved configure file", async () => {
  const { calls, options } = create({
    exists: jest.fn(async (file) => String(file).endsWith("Makefile.in")),
  });
  await configureRpmSource(options);
  expect(options.runInteractive).toHaveBeenCalledWith("./autogen.sh", [], expect.any(Object));
  expect(calls.filter(([kind]) => kind === "copy")).toHaveLength(0);
});

test("checks normalized package versions and git release identifiers", async () => {
  for (const [override, makefile] of [
    ["1.2-0.gitabc", "PACKAGE_VERSION = 1.2\nPACKAGE_RELEASE = 0.gitabc\n"],
    ["2026.11.27", "PACKAGE_VERSION = 2026.11.27\nPACKAGE_RELEASE = 0\n"],
    ["nightly", "PACKAGE_VERSION = nightly\nPACKAGE_RELEASE = 0\n"],
  ]) {
    const options = create({
      packageVersionOverride: override,
      env: (name, fallback) =>
        name === "PACKAGE_VERSION_OVERRIDE" ? override : name === "APPLY_PATCHES" ? "1" : fallback,
      readFile: jest.fn(async (file) =>
        String(file).endsWith("configure-inputs.json")
          ? Promise.reject(Object.assign(new Error("missing"), { code: "ENOENT" }))
          : String(file).endsWith("Makefile")
            ? makefile
            : "configure contents\n",
      ),
    }).options;
    await expect(configureRpmSource(options)).resolves.toMatchObject({
      configureOptions: ["--enable-lto"],
    });
  }
});

test("reconfigures when a matching stamp has no Makefile", async () => {
  const { options } = create({
    exists: jest.fn(
      async (file) => String(file).endsWith("configure") || String(file).endsWith("Makefile.in"),
    ),
  });
  options.readFile.mockImplementation(async (file) =>
    String(file).endsWith("configure-inputs.json")
      ? `${JSON.stringify(inputs)}\n`
      : "configure contents\n",
  );
  await configureRpmSource(options);
  expect(options.runInteractive).toHaveBeenCalledWith(
    "./configure",
    ["--enable-lto"],
    expect.any(Object),
  );
});

test("supports empty configure options and an unset PATH", async () => {
  const { options } = create({ config: { CONFIGURE_OPTIONS: "" } });
  const originalPath = process.env.PATH;
  delete process.env.PATH;
  try {
    await expect(configureRpmSource(options)).resolves.toMatchObject({ configureOptions: [] });
  } finally {
    if (originalPath === undefined) delete process.env.PATH;
    else process.env.PATH = originalPath;
  }
});

test("rejects a missing Autotools command and a mismatched package identity", async () => {
  const missingTool = create({
    commandExists: jest.fn(async () => false),
    exists: jest.fn(async () => false),
  });
  await expect(configureRpmSource(missingTool.options)).rejects.toThrow(
    "missing Autotools component",
  );
  const mismatch = create({
    packageVersionOverride: "1.3",
    env: (name, fallback) =>
      name === "PACKAGE_VERSION_OVERRIDE" ? "1.3" : name === "APPLY_PATCHES" ? "1" : fallback,
    readFile: jest.fn(async (file) =>
      String(file).endsWith("configure-inputs.json")
        ? Promise.reject(Object.assign(new Error("missing"), { code: "ENOENT" }))
        : String(file).endsWith("Makefile")
          ? "PACKAGE_VERSION = 1.2\nPACKAGE_RELEASE = 0\n"
          : "configure contents\n",
    ),
  });
  await expect(configureRpmSource(mismatch.options)).rejects.toThrow(
    "does not match expected 1.3-0",
  );
});
