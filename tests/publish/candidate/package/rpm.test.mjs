import { expect, jest, test } from "@jest/globals";
import publishRpmCandidate from "../../../../src/publish/candidate/package/rpm.mjs";

const setup = () => ({
  copyOptional: jest.fn(async () => {}),
  copyProvenance: jest.fn(async () => {}),
  copyRelease: jest.fn(async (_source, relative) => `/generation/${relative}`),
  releaseTarget: (value) => `/publish/${value}`,
  switchTarget: jest.fn(async () => {}),
});

test("publishes a stable RPM and updates its stable alias", async () => {
  const input = setup();
  await expect(
    publishRpmCandidate({
      ...input,
      candidate: "candidate-1",
      containerValidationFile: "/container.json",
      mode: "stable",
      rpmDir: "/rpm",
      version: "1.2",
      validationFile: "",
    }),
  ).resolves.toBe("/rpm/validation.json");
  expect(input.copyRelease).toHaveBeenCalledWith("/rpm", "el10/x86_64/1.2");
  expect(input.switchTarget).toHaveBeenCalledTimes(2);
});

test("publishes an RPM preview with the supplied validation file", async () => {
  const input = setup();
  await publishRpmCandidate({
    ...input,
    candidate: "candidate-1",
    containerValidationFile: "",
    mode: "preview",
    rpmDir: "/rpm",
    version: "1.2",
    validationFile: "/provided/validation.json",
  });
  expect(input.copyRelease).toHaveBeenCalledWith("/rpm", "el10/x86_64/previews/candidate-1");
  expect(input.switchTarget).toHaveBeenCalledTimes(1);
});
