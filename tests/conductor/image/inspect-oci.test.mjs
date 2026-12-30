import { expect, jest, test } from "@jest/globals";
import inspectOciImage from "../../../src/conductor/image/inspect-oci.mjs";

const imageConfig = JSON.stringify({
  os: "linux",
  architecture: "amd64",
  config: { Labels: { revision: "checked" } },
});

test("inspects an OCI image digest and platform", async () => {
  const run = jest.fn(async (_command, args) => ({
    stdout: args.includes("--config") ? imageConfig : `sha256:${"a".repeat(64)} linux/amd64\n`,
  }));
  await expect(
    inspectOciImage({
      image: "oci-archive:/tmp/image.tar",
      expectedLabels: { revision: "checked" },
      run,
    }),
  ).resolves.toMatchObject({ digest: `sha256:${"a".repeat(64)}`, platform: "linux/amd64" });
  expect(run).toHaveBeenCalledWith(
    "skopeo",
    ["inspect", "--format", "{{.Digest}} {{.Os}}/{{.Architecture}}", "oci-archive:/tmp/image.tar"],
    { capture: true },
  );
  expect(run).toHaveBeenNthCalledWith(
    2,
    "skopeo",
    ["inspect", "--config", "oci-archive:/tmp/image.tar"],
    { capture: true },
  );
});

test("returns empty labels when the image config omits labels", async () => {
  const run = jest.fn(async (_command, args) => ({
    stdout: args.includes("--config")
      ? JSON.stringify({ os: "linux", architecture: "amd64", config: {} })
      : `sha256:${"d".repeat(64)} linux/amd64`,
  }));
  await expect(inspectOciImage({ image: "image", run })).resolves.toMatchObject({ labels: {} });
});

test("validates auth options, references, digests, and platform", async () => {
  const run = jest.fn(async (_command, args) => ({
    stdout: args.includes("--config") ? imageConfig : `sha256:${"b".repeat(64)} linux/amd64`,
  }));
  await inspectOciImage({ image: "docker://image", authFile: "/auth.json", run });
  expect(run.mock.calls[0][1]).toContain("/auth.json");
  await expect(inspectOciImage({ image: "", run })).rejects.toThrow("reference is required");
  await expect(inspectOciImage({ image: "image", run: null })).rejects.toThrow(
    "runner is required",
  );
  await expect(
    inspectOciImage({ image: "image", run: async () => ({ stdout: "invalid linux/amd64" }) }),
  ).rejects.toThrow("invalid SHA256 digest");
  await expect(
    inspectOciImage({ image: "image", run: async () => ({ stdout: " " }) }),
  ).rejects.toThrow("invalid SHA256 digest");
  await expect(
    inspectOciImage({
      image: "image",
      run: async () => ({ stdout: `sha256:${"c".repeat(64)} linux/arm64` }),
    }),
  ).rejects.toThrow("linux/amd64");
  await expect(
    inspectOciImage({
      image: "image",
      run: async () => ({ stdout: `sha256:${"c".repeat(64)} linux/amd64 extra` }),
    }),
  ).rejects.toThrow("invalid SHA256 digest");
  await expect(
    inspectOciImage({
      image: "image",
      run: async () => ({ stdout: `sha256:${"c".repeat(64)} linux/amd64` }),
    }),
  ).rejects.toThrow("config could not be inspected");
  await expect(
    inspectOciImage({
      image: "image",
      expectedLabels: { revision: "expected" },
      run: async (_command, args) => ({
        stdout: args.includes("--config")
          ? JSON.stringify({ os: "linux", architecture: "amd64", config: { Labels: {} } })
          : `sha256:${"c".repeat(64)} linux/amd64`,
      }),
    }),
  ).rejects.toThrow("label does not match");
  await expect(
    inspectOciImage({
      image: "image",
      run: async (_command, args) => ({
        stdout: args.includes("--config")
          ? JSON.stringify({ os: "linux", architecture: "arm64", config: { Labels: {} } })
          : `sha256:${"c".repeat(64)} linux/amd64`,
      }),
    }),
  ).rejects.toThrow("config must use");
});

test("preserves a config command failure without printing invalid JSON", async () => {
  const image = "oci-archive:/tmp/export.tar";
  const run = async (_, args) => {
    if (args.includes("--config")) throw new Error("no descriptor found");
    return { stdout: "sha256:" + "c".repeat(64) + " linux/amd64" };
  };
  await expect(inspectOciImage({ image, run })).rejects.toThrow("no descriptor found");
});
