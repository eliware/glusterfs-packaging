import { afterEach, test, expect, jest } from "@jest/globals";
import publishLocalImage from "../../../src/local-image/publish/run.mjs";

const originalRuntime = process.env.CONTAINER_RUNTIME;
const setup = (overrides = {}) => ({
  runtime: "podman",
  image: "ghcr.io/example/gluster:11.2",
  aliases: [],
  publishImage: false,
  publishScript: "/repo/bin/publish-image.mjs",
  loggedRun: jest.fn(async () => {}),
  loggedInteractive: jest.fn(async () => {}),
  ...overrides,
});

afterEach(() => {
  if (originalRuntime === undefined) delete process.env.CONTAINER_RUNTIME;
  else process.env.CONTAINER_RUNTIME = originalRuntime;
});

test("tags aliases and skips publication when publication is disabled", async () => {
  const input = setup({ aliases: ["latest", "stable"] });
  await publishLocalImage(input);
  expect(input.loggedRun).toHaveBeenNthCalledWith(1, "podman", [
    "tag",
    input.image,
    "ghcr.io/example/gluster:latest",
  ]);
  expect(input.loggedRun).toHaveBeenNthCalledWith(2, "podman", [
    "tag",
    input.image,
    "ghcr.io/example/gluster:stable",
  ]);
  expect(input.loggedInteractive).not.toHaveBeenCalled();
});

test("publishes the main image and each alias", async () => {
  const input = setup({ aliases: ["latest", "stable"], publishImage: true });
  await publishLocalImage(input);
  expect(input.loggedInteractive).toHaveBeenNthCalledWith(
    1,
    "node",
    [input.publishScript, input.image],
    { env: expect.objectContaining({ CONTAINER_RUNTIME: "podman" }) },
  );
  expect(input.loggedInteractive).toHaveBeenNthCalledWith(
    2,
    "node",
    [input.publishScript, "ghcr.io/example/gluster:latest"],
    { env: expect.objectContaining({ CONTAINER_RUNTIME: "podman" }) },
  );
  expect(input.loggedInteractive).toHaveBeenNthCalledWith(
    3,
    "node",
    [input.publishScript, "ghcr.io/example/gluster:stable"],
    { env: expect.objectContaining({ CONTAINER_RUNTIME: "podman" }) },
  );
});

test("publishes one image without aliases", async () => {
  const input = setup({ publishImage: true });
  await publishLocalImage(input);
  expect(input.loggedRun).not.toHaveBeenCalled();
  expect(input.loggedInteractive).toHaveBeenCalledTimes(1);
});
