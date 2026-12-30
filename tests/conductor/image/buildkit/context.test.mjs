import { expect, jest, test } from "@jest/globals";
const operations = { mkdir: jest.fn(), cp: jest.fn(), rm: jest.fn(), access: jest.fn() };
jest.unstable_mockModule("node:fs/promises", () => operations);
const { default: createImageBuildContext } =
  await import("../../../../src/conductor/image/buildkit/context.mjs");
test.each(["rpm", "deb"])("creates a %s context with production defaults", async (format) => {
  const input = createInput({
    lane: { format },
    mkdir: undefined,
    cp: undefined,
    rm: undefined,
    exists: undefined,
  });
  await createImageBuildContext(input);
  for (const effect of Object.values(operations)) expect(effect).toHaveBeenCalled();
});

const lane = { format: "rpm" };
const createInput = (overrides = {}) => ({
  sourceRoot: "/repo",
  contextRoot: "/work/context",
  lane,
  distribution: "centos-stream",
  packageRepositoryRoot: "/published/repo",
  packageSigningKeyRoot: "/published/keys",
  mkdir: jest.fn(async () => {}),
  cp: jest.fn(async () => {}),
  rm: jest.fn(async () => {}),
  exists: jest.fn(async () => true),
  ...overrides,
});

test("creates a minimal RPM context with package and key named contexts", async () => {
  const input = createInput();
  await expect(createImageBuildContext(input)).resolves.toEqual({
    context: "/work/context",
    dockerfile: "/work/context/containers/centos10-gluster.Dockerfile",
    namedContexts: [
      { name: "package-repository", path: "/published/repo" },
      { name: "repository-key", path: "/published/keys" },
    ],
  });
  expect(input.rm).toHaveBeenCalledWith("/work/context", { recursive: true, force: true });
  expect(input.cp).toHaveBeenCalledTimes(2);
});

test("selects Oracle and Debian inputs for their image lanes", async () => {
  const oracle = createInput({ distribution: "oracle" });
  await expect(createImageBuildContext(oracle)).resolves.toMatchObject({
    dockerfile: "/work/context/containers/oracle10-gluster.Dockerfile",
  });
  const debian = createInput({ lane: { format: "deb" }, distribution: "ubuntu" });
  await createImageBuildContext(debian);
  expect(debian.cp).toHaveBeenCalledTimes(3);
  expect(debian.cp).toHaveBeenCalledWith(
    "/repo/assets/eliware-brand.svg",
    "/work/context/assets/eliware-brand.svg",
    expect.any(Object),
  );
});

test("rejects unsafe paths, unsupported lanes, and missing context inputs", async () => {
  await expect(createImageBuildContext(createInput({ sourceRoot: "relative" }))).rejects.toThrow(
    "paths must be absolute",
  );
  await expect(createImageBuildContext(createInput({ contextRoot: "relative" }))).rejects.toThrow(
    "paths must be absolute",
  );
  await expect(createImageBuildContext(createInput({ lane: null }))).rejects.toThrow(
    "supported package lane",
  );
  await expect(createImageBuildContext(createInput({ lane: { format: "other" } }))).rejects.toThrow(
    "RPM or DEB lane",
  );
  await expect(
    createImageBuildContext(createInput({ packageRepositoryRoot: "relative" })),
  ).rejects.toThrow("package repository context");
  await expect(
    createImageBuildContext(createInput({ packageSigningKeyRoot: "relative" })),
  ).rejects.toThrow("package signing keys context");
  await expect(
    createImageBuildContext(createInput({ exists: async (file) => file !== "/published/repo" })),
  ).rejects.toThrow("package repository context");
  await expect(
    createImageBuildContext(createInput({ exists: async (file) => file !== "/published/keys" })),
  ).rejects.toThrow("package signing keys context");
  await expect(
    createImageBuildContext(
      createInput({ exists: async (file) => file !== "/repo/bin/gluster-bootstrap.mjs" }),
    ),
  ).rejects.toThrow("input is missing");
});
