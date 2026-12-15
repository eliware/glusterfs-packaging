import { jest, test, expect } from "@jest/globals";
import prepareAutotools from "../../../../src/package-build/rpms/configure/autotools.mjs";

jest.spyOn(console, "log").mockImplementation(() => {});

function createOptions() {
  return {
    buildEnv: {},
    commandExists: jest.fn(async () => true),
    copyFile: jest.fn(async () => {}),
    exists: jest.fn(async () => false),
    rm: jest.fn(async () => {}),
    runInteractive: jest.fn(async () => {}),
    sourceDir: "/source",
  };
}

test("uses generated files without checking Autotools", async () => {
  const options = createOptions();
  options.exists.mockResolvedValue(true);
  await prepareAutotools(options);
  expect(options.commandExists).not.toHaveBeenCalled();
  expect(options.runInteractive).not.toHaveBeenCalled();
});

test("reports the first missing Autotools component", async () => {
  const options = createOptions();
  options.commandExists.mockImplementation(async (tool) => tool !== "automake");
  await expect(prepareAutotools(options)).rejects.toThrow("missing Autotools component: automake");
  expect(options.commandExists).toHaveBeenCalledTimes(2);
  expect(options.runInteractive).not.toHaveBeenCalled();
});

test("restores the upstream configure file when autogen fails", async () => {
  const options = createOptions();
  options.exists.mockImplementation(async (file) => file === "/source/configure");
  options.runInteractive.mockRejectedValue(new Error("autogen failed"));
  await expect(prepareAutotools(options)).rejects.toThrow("autogen failed");
  expect(options.copyFile).toHaveBeenNthCalledWith(
    1,
    "/source/configure",
    "/source/.configure.upstream",
  );
  expect(options.copyFile).toHaveBeenNthCalledWith(
    2,
    "/source/.configure.upstream",
    "/source/configure",
  );
  expect(options.rm).toHaveBeenCalledWith("/source/.configure.upstream", { force: true });
});
