import { expect, jest, test } from "@jest/globals";
import createPublicationDiagnostics from "../../../src/publish/package-candidate/diagnostics.mjs";

test("writes timestamped diagnostics when the debug path is configured", async () => {
  const append = jest.fn(async () => {});
  const diagnostic = createPublicationDiagnostics({
    readEnv: () => "/logs/publication.log",
    append,
    now: () => "2026-12-27T00:00:00.000Z",
  });
  await diagnostic("start");
  expect(append).toHaveBeenCalledWith(
    "/logs/publication.log",
    "[publish-package-candidate] 2026-12-27T00:00:00.000Z start\n",
  );
});

test("skips writes when the debug path is empty", async () => {
  const append = jest.fn(async () => {});
  await createPublicationDiagnostics({ readEnv: () => "", append })("start");
  expect(append).not.toHaveBeenCalled();
});

test("uses an empty debug path when no environment reader is supplied", async () => {
  const append = jest.fn(async () => {});
  await createPublicationDiagnostics(undefined)("start");
  expect(append).not.toHaveBeenCalled();
});
