import { test, expect, jest } from "@jest/globals";
import complete from "../../../../src/conductor/complete/lane/package.mjs";
import fixture from "../../../../test-fixtures/publication.mjs";
import matches from "../../../../src/package/validation/checkpoint-inputs-match.mjs";

function setup(mode = "stable") {
  const { lane, pending } = fixture("epel10", mode);
  const result = pending.build;
  lane.builderImage = result.builder_image;
  return {
    lane,
    result,
    checkpoint: {},
    smoke: JSON.parse(JSON.stringify(pending.validation)),
    candidate: "/work/1234/" + lane.id,
    validationFile: "validation.json",
    wait: jest.fn(),
    sign: jest.fn(),
    writeProvenance: jest.fn(),
    saveStageCheckpoint: jest.fn(),
    baseImageReference: () => "base",
    baseDigest: () => "digest",
    packageRepositoryUrl: () => "/repo/",
  };
}
test.each(["stable", "preview"])(
  "signs %s after a single smoke-test and resumes without duplicate writes",
  async (mode) => {
    const input = setup(mode);
    const { checkpoint, packageRecord } = await complete(input);
    expect(input.wait).toHaveBeenCalledTimes(1);
    expect(input.sign).toHaveBeenCalledTimes(1);
    expect(input.writeProvenance).toHaveBeenCalledWith(
      input.lane,
      input.candidate,
      input.result,
      input.validationFile,
    );
    expect(checkpoint.package_candidate.status).toBe("publication-ready");
    expect(matches(packageRecord, input.lane)).toBe(true);
    expect(matches({ ...packageRecord, validation: undefined }, input.lane)).toBe(false);
    await complete({ ...input, checkpoint });
    await complete({ ...input, packageCheckpoint: packageRecord });
    expect(input.sign).toHaveBeenCalledTimes(1);
    expect(input.saveStageCheckpoint).toHaveBeenCalledTimes(1);
    expect(input.writeProvenance).toHaveBeenCalledTimes(1);
  },
);
test.each(["stage", "run_id", "attempt", "source_commit", "candidate_digest", "checks"])(
  "rejects invalid %s before signing",
  async (key) => {
    const input = setup();
    delete input.smoke[key];
    input.result.validation = input.smoke;
    await expect(complete(input)).rejects.toThrow();
    expect(input.sign).not.toHaveBeenCalled();
    expect(input.saveStageCheckpoint).not.toHaveBeenCalled();
    expect(input.writeProvenance).not.toHaveBeenCalled();
  },
);
test("dry runs skip signing and unpublished candidates skip provenance", async () => {
  const input = setup();
  await complete({ ...input, dryRun: true });
  expect(input.sign).not.toHaveBeenCalled();
  const output = await complete({ ...input, skipPublication: true });
  expect(output.packageRecord.status).toBe("candidate");
  expect(input.writeProvenance).not.toHaveBeenCalled();
  expect(input.saveStageCheckpoint).not.toHaveBeenCalled();
});
test("signing failure stops publication", async () => {
  const input = setup();
  input.sign.mockRejectedValue(new Error("signing"));
  await expect(complete(input)).rejects.toThrow("signing");
  expect(input.saveStageCheckpoint).not.toHaveBeenCalled();
  expect(input.writeProvenance).not.toHaveBeenCalled();
});
test("requires valid proof before default signing operations", async () => {
  const input = setup();
  await expect(
    complete({ ...input, wait: undefined, sign: undefined, smoke: null }),
  ).rejects.toThrow("missing");
});
test.each(["0", "bad", "Infinity", "-1", "2.3"])(
  "rejects timeout %s before signing",
  async (value) => {
    const input = setup();
    await expect(complete({ ...input, readEnv: () => value })).rejects.toThrow(
      "CONDUCTOR_CANDIDATE_READY_TIMEOUT_MS",
    );
    expect(input.wait).not.toHaveBeenCalled();
    expect(input.sign).not.toHaveBeenCalled();
    expect(input.saveStageCheckpoint).not.toHaveBeenCalled();
  },
);
