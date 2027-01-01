import { test, expect, jest } from "@jest/globals";
import create from "../../src/conductor/package-smoke-runner.mjs";
test("runs one local smoke-test without inherited secrets", async () => {
  const run = jest.fn();
  const verifyAuthority = jest.fn();
  const smoke = create({
    runtime: { verifyAuthority },
    services: { repoRoot: "/app", run, readFile: async () => '{"stage":"smoke-test"}' },
  });
  const args = {
    lane: { id: "epel10-stable", distribution: "epel10", format: "rpm" },
    candidateDir: "/candidate",
    attempt: 1,
  };
  await expect(smoke(args)).resolves.toEqual({ stage: "smoke-test" });
  expect(run).toHaveBeenCalledTimes(1);
  const [, command, { env }] = run.mock.calls[0];
  expect(command).toEqual(["/app/bin/smoke-test.mjs"]);
  expect(env.CONDUCTOR_SMOKE_STAGE).toBe("smoke-test");
  expect(env).not.toHaveProperty("GNUPGHOME");
  expect(verifyAuthority).toHaveBeenCalledTimes(2);
  run.mockRejectedValue(new Error("bad headers"));
  await expect(smoke(args)).rejects.toMatchObject({ terminalSmokeFailure: true });
});
test("retains interrupted smoke evidence on cancellation", async () => {
  const runtime = { verifyAuthority: jest.fn(), signal: AbortSignal.abort() };
  const smoke = create({
    runtime,
    services: {
      repoRoot: "/app",
      run: async () => {
        throw new Error("cancelled");
      },
    },
  });
  await expect(smoke({ candidateDir: "/work", lane: {} })).rejects.not.toHaveProperty(
    "terminalSmokeFailure",
  );
});
