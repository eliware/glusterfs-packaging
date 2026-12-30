import { jest, expect, test } from "@jest/globals";
const execFile = jest.fn((command, args, options, done) => done(null, { stdout: " fixture\n" }));
jest.unstable_mockModule("node:child_process", () => ({ execFile }));
const { default: resolveToken } = await import("../../src/github-quota/auth.mjs");
test("prefers explicit credentials before environment credentials and the CLI", async () => {
  const env = jest.replaceProperty(process, "env", { GH_TOKEN: "first", GITHUB_TOKEN: "second" });
  try {
    expect(await resolveToken("explicit")).toBe("explicit");
    expect(await resolveToken()).toBe("first");
    delete process.env.GH_TOKEN;
    expect(await resolveToken()).toBe("second");
    expect(execFile).not.toHaveBeenCalled();
    delete process.env.GITHUB_TOKEN;
    expect(await resolveToken()).toBe("fixture");
    expect(execFile).toHaveBeenCalledWith(
      "gh",
      ["auth", "token"],
      { timeout: 5000 },
      expect.any(Function),
    );
  } finally {
    env.restore();
  }
});
test("allows anonymous access if the CLI fails", async () => {
  expect(
    await resolveToken("", async () => {
      throw new Error("unavailable");
    }),
  ).toBe("");
});
