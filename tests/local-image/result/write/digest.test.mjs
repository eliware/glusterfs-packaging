import { expect, jest, test } from "@jest/globals";
import findPublishedImageDigest from "../../../../src/local-image/result/write/digest.mjs";

test("selects the digest for the image repository", async () => {
  const run = jest.fn(async () => ({
    stdout: "ghcr.io/eliware/other@sha256:wrong\nghcr.io/eliware/gluster@sha256:published\n",
  }));
  await expect(
    findPublishedImageDigest({
      runtime: "docker",
      image: "ghcr.io/eliware/gluster:11.2",
      run,
    }),
  ).resolves.toBe("sha256:published");
  expect(run).toHaveBeenCalledWith(
    "docker",
    [
      "image",
      "inspect",
      "--format",
      "{{range .RepoDigests}}{{println .}}{{end}}",
      "ghcr.io/eliware/gluster:11.2",
    ],
    { capture: true },
  );
});

test("returns no digest when inspection has no matching repository", async () => {
  const run = jest.fn(async () => ({ stdout: "registry.example:5000/other@sha256:wrong\n" }));
  await expect(
    findPublishedImageDigest({
      runtime: "podman",
      image: "registry.example:5000/gluster",
      run,
    }),
  ).resolves.toBeUndefined();
});

test("uses the repository without a tag when the image has no tag", async () => {
  await expect(
    findPublishedImageDigest({
      runtime: "docker",
      image: "ghcr.io/eliware/gluster",
      run: async () => ({ stdout: "ghcr.io/eliware/gluster@sha256:local\n" }),
    }),
  ).resolves.toBe("sha256:local");
});

test("rejects a missing published digest when publication requires one", async () => {
  const run = jest.fn(async () => ({ stdout: "" }));
  await expect(
    findPublishedImageDigest({
      runtime: "docker",
      image: "ghcr.io/eliware/gluster:11.2",
      run,
      required: true,
    }),
  ).rejects.toThrow("no published digest found for ghcr.io/eliware/gluster:11.2");
});
