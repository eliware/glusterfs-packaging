import { expect, jest, test } from "@jest/globals";
import createImageBuildIdentity from "../../../../../src/conductor/run/image/buildkit/request-identity.mjs";

test("binds retry identity to image inputs and allows a safe retry", async () => {
  const requestFile = "/work/run/lane/image.json.request.json";
  const saved = new Map();
  let identityExists = false;
  const writeFile = jest.fn(async (file, data) => {
    saved.set(file, data);
    identityExists = true;
  });
  const exists = jest.fn(async (file) => file === requestFile && identityExists);
  const input = {
    imageResultFile: "/work/run/lane/image.json",
    runId: "run-1",
    lane: { id: "lane-1", format: "deb", sourceCommit: "a".repeat(40) },
    distribution: "debian",
    fields: { version: "27.0.0" },
    workspaceRoot: "/work",
    createRequestId: () => "1234567890123",
    exists,
    readFile: async () => saved.get(requestFile),
    writeFile,
  };
  await createImageBuildIdentity(input);
  await expect(createImageBuildIdentity(input)).resolves.toEqual({
    requestId: "1234567890123",
    attempt: 2,
  });
  await expect(
    createImageBuildIdentity({ ...input, fields: { version: "27.0.1" } }),
  ).rejects.toThrow("invalid or belongs to another target");
});
