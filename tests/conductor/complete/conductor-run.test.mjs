import { test, expect, jest } from "@jest/globals";
import completeConductorRun from "../../../src/conductor/complete/conductor-run.mjs";

const setup = (overrides = {}) => ({
  results: [{ status: "fulfilled", value: { image_failures: [] } }],
  lanes: [{ id: "lane1" }],
  next: { runs: [{ results: [] }] },
  publicationValidationFailed: false,
  runId: "r1",
  dryRun: false,
  env: (_key, fallback) => fallback,
  hasRequiredImageFailure: () => false,
  log: jest.fn(),
  generateReleaseReport: jest.fn(async () => ({ cardUrl: "https://reports/card" })),
  exists: async () => true,
  notifyConductor: jest.fn(async () => {}),
  finalizePublication: jest.fn(async () => {}),
  ...overrides,
});

test("publishes the report and sends a success summary", async () => {
  process.exitCode = 0;
  const input = setup();
  await expect(completeConductorRun(input)).resolves.toMatchObject({
    successful: true,
    publicationReady: true,
  });
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ status: "success", report: { cardUrl: "https://reports/card" } }),
  );
  process.exitCode = 0;
});

test("reports rejected lanes and skips reports for dry runs", async () => {
  process.exitCode = 0;
  const input = setup({ results: [{ status: "rejected", reason: "failed" }], dryRun: true });
  await expect(completeConductorRun(input)).resolves.toMatchObject({ successful: false });
  expect(input.notifyConductor).not.toHaveBeenCalled();
  expect(input.generateReleaseReport).not.toHaveBeenCalled();
  process.exitCode = 0;
});

test("reports failure when report generation fails", async () => {
  process.exitCode = 0;
  const input = setup({
    results: [
      {
        status: "fulfilled",
        value: {
          status: "partial",
          images: {},
          image_failures: [{ distribution: "oracle", error: "failed" }],
        },
      },
    ],
    generateReleaseReport: async () => {
      throw new Error("report unavailable");
    },
  });
  await expect(completeConductorRun(input)).resolves.toMatchObject({
    successful: false,
    publicationReady: false,
  });
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ status: "failure", report: null }),
  );
  process.exitCode = 0;
});

test("blocks publication and warns about optional image failures", async () => {
  process.exitCode = 0;
  const input = setup({
    results: [
      { status: "fulfilled", value: { status: "partial", images: {}, image_failures: [] } },
    ],
  });
  await expect(completeConductorRun(input)).resolves.toMatchObject({
    successful: false,
    publicationReady: false,
  });
  expect(input.finalizePublication).not.toHaveBeenCalled();
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ status: "warning" }),
  );
  process.exitCode = 0;
});

test("marks required image and publication failures", async () => {
  process.exitCode = 0;
  const input = setup({
    publicationValidationFailed: true,
    hasRequiredImageFailure: () => true,
    exists: async () => false,
  });
  await expect(completeConductorRun(input)).resolves.toMatchObject({
    successful: false,
    publicationReady: false,
  });
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ status: "failure" }),
  );
  expect(input.generateReleaseReport).toHaveBeenCalledWith(
    expect.objectContaining({ publicationValidationFailed: true, updateLatest: false }),
  );
  process.exitCode = 0;
});

test("notifies about a rejected lane without result details", async () => {
  process.exitCode = 0;
  const input = setup({ results: [{ status: "rejected", reason: "lane failed" }] });
  await expect(completeConductorRun(input)).resolves.toMatchObject({
    successful: false,
    publicationReady: false,
  });
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ status: "failure" }),
  );
  process.exitCode = 0;
});

test("does not use a prior process exit code as this run's result", async () => {
  process.exitCode = 1;
  const input = setup();
  await expect(completeConductorRun(input)).resolves.toMatchObject({
    successful: true,
    publicationReady: true,
  });
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ status: "success" }),
  );
  process.exitCode = 0;
});

test("marks current publication queue failures as unsuccessful", async () => {
  process.exitCode = 0;
  await expect(
    completeConductorRun(setup({ publicationErrors: [{ label: "image" }] })),
  ).resolves.toMatchObject({
    successful: false,
    publicationReady: false,
  });
  process.exitCode = 0;
});

test("marks final manifest failures as unsuccessful", async () => {
  process.exitCode = 0;
  const input = setup({
    finalizePublication: jest.fn(async () => {
      throw new Error("manifest verify failed");
    }),
  });
  await expect(completeConductorRun(input)).resolves.toMatchObject({
    successful: false,
    publicationReady: false,
  });
  expect(input.notifyConductor).toHaveBeenCalledWith(
    expect.objectContaining({ status: "failure" }),
  );
  process.exitCode = 0;
});

test("reports three complete lanes and six image errors after validation fails", async () => {
  const lanes = Array.from({ length: 6 }, (_, i) => ({ id: String(i) }));
  const results = lanes.map((_, i) => ({
    status: "fulfilled",
    value: {
      status: i < 3 ? "published" : "partial",
      image_failures: i < 3 ? [] : [{ distribution: "a" }, { distribution: "b" }],
    },
  }));
  const input = setup({ lanes, results, publicationValidationFailed: true });
  try {
    expect(await completeConductorRun(input)).toEqual({
      successful: false,
      publicationReady: false,
    });
    expect(input.log).toHaveBeenCalledWith("run result", "run=r1 success=false lanes=3/6");
    expect(input.notifyConductor).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "failure",
        fields: expect.arrayContaining([{ name: "Lanes", value: "3/6 lanes completed" }]),
      }),
    );
    expect(input.finalizePublication).not.toHaveBeenCalled();
  } finally {
    process.exitCode = 0;
  }
});
