import { expect, jest, test } from "@jest/globals";
import loadImageBuildIdentity from "../../../../../src/conductor/run/image/buildkit/identity.mjs";

test("creates and persists a decimal request identity", async () => {
  const writeFile = jest.fn();
  await expect(
    loadImageBuildIdentity({
      file: "/image/request.json",
      runId: "run-1",
      lane: "debian-stable",
      distribution: "debian",
      createRequestId: () => "1234567890123",
      exists: async () => false,
      readFile: jest.fn(),
      writeFile,
    }),
  ).resolves.toEqual({ requestId: "1234567890123", attempt: 1 });
  expect(writeFile).toHaveBeenCalledWith(
    "/image/request.json",
    expect.stringContaining('"attempt":1'),
  );
});

test("preserves the request and increments a repeated build attempt", async () => {
  const writeFile = jest.fn();
  await expect(
    loadImageBuildIdentity({
      file: "/image/request.json",
      runId: "run-1",
      lane: "debian-stable",
      distribution: "debian",
      createRequestId: jest.fn(),
      exists: async () => true,
      readFile: async () =>
        JSON.stringify({
          run_id: "run-1",
          lane: "debian-stable",
          distribution: "debian",
          request_id: "1234567890123",
          attempt: 2,
        }),
      writeFile,
    }),
  ).resolves.toEqual({ requestId: "1234567890123", attempt: 3 });
  expect(writeFile).toHaveBeenCalledWith(
    "/image/request.json",
    expect.stringContaining('"attempt":3'),
  );
});

test.each(["uuid", undefined])("rejects invalid request ID %s", async (requestId) => {
  await expect(
    loadImageBuildIdentity({
      file: "/image/request.json",
      runId: "run-1",
      lane: "debian-stable",
      distribution: "debian",
      createRequestId: () => requestId,
      exists: async () => false,
      readFile: jest.fn(),
      writeFile: jest.fn(),
    }),
  ).rejects.toThrow("request ID must be decimal");
});

test("rejects saved identity from another target", async () => {
  await expect(
    loadImageBuildIdentity({
      file: "/image/request.json",
      runId: "run-1",
      lane: "debian-stable",
      distribution: "debian",
      createRequestId: jest.fn(),
      exists: async () => true,
      readFile: async () =>
        JSON.stringify({
          run_id: "run-1",
          lane: "debian-stable",
          distribution: "ubuntu",
          request_id: "1234567890123",
          attempt: 1,
        }),
      writeFile: jest.fn(),
    }),
  ).rejects.toThrow("belongs to another target");
});

test("requires recovery when the prior attempt left an export or proof", async () => {
  await expect(
    loadImageBuildIdentity({
      file: "/image/request.json",
      runId: "run-1",
      lane: "debian-stable",
      distribution: "debian",
      createRequestId: jest.fn(),
      exists: async () => true,
      readFile: async () =>
        JSON.stringify({
          run_id: "run-1",
          lane: "debian-stable",
          distribution: "debian",
          request_id: "1234567890123",
          attempt: 1,
        }),
      writeFile: jest.fn(),
      beforeRetry: async () => false,
    }),
  ).rejects.toThrow("previous image build attempt needs recovery");
});

test.each([
  [
    {
      run_id: "other",
      lane: "debian-stable",
      distribution: "debian",
      request_id: "123",
      attempt: 1,
    },
  ],
  [{ run_id: "run-1", lane: "other", distribution: "debian", request_id: "123", attempt: 1 }],
  [
    {
      run_id: "run-1",
      lane: "debian-stable",
      distribution: "other",
      request_id: "123",
      attempt: 1,
    },
  ],
  [
    {
      run_id: "run-1",
      lane: "debian-stable",
      distribution: "debian",
      request_id: "bad",
      attempt: 1,
    },
  ],
  [{ run_id: "run-1", lane: "debian-stable", distribution: "debian", attempt: 1 }],
  [
    {
      run_id: "run-1",
      lane: "debian-stable",
      distribution: "debian",
      request_id: "123",
      attempt: "1",
    },
  ],
  [
    {
      run_id: "run-1",
      lane: "debian-stable",
      distribution: "debian",
      request_id: "123",
      attempt: 0,
    },
  ],
])("rejects invalid persisted identity %j", async (previous) => {
  await expect(
    loadImageBuildIdentity({
      file: "/image/request.json",
      runId: "run-1",
      lane: "debian-stable",
      distribution: "debian",
      createRequestId: jest.fn(),
      exists: async () => true,
      readFile: async () => JSON.stringify(previous),
      writeFile: jest.fn(),
    }),
  ).rejects.toThrow("persisted image request identity is invalid");
});
