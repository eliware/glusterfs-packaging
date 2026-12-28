import { expect, jest, test } from "@jest/globals";
import readPushedImageDigest from "../../../src/publish/image/digest.mjs";

test("reads the matching digest with the configured runtime", async () => {
  const execute = jest.fn(async () => ({
    stdout: "ghcr.io/eliware/gluster@sha256:published\n",
  }));
  await expect(
    readPushedImageDigest({
      image: "ghcr.io/eliware/gluster:11.2",
      repository: "ghcr.io/eliware/gluster",
      runtime: "docker",
      execute,
    }),
  ).resolves.toBe("sha256:published");
  expect(execute).toHaveBeenCalledWith(
    "docker",
    [
      "image",
      "inspect",
      "ghcr.io/eliware/gluster:11.2",
      "--format",
      "{{range .RepoDigests}}{{println .}}{{end}}",
    ],
    { capture: true },
  );
});

test.each([
  {
    image: "registry.example:5000/team/image:tag",
    repository: "registry.example:5000/team/image",
    output: "registry.example:5000/team/image@sha256:published\n",
  },
  {
    image: "ghcr.io/eliware/gluster",
    repository: "ghcr.io/eliware/gluster",
    output: "ghcr.io/eliware/gluster@sha256:published\n",
  },
])("matches the repository digest for $image", async ({ image, repository, output }) => {
  await expect(
    readPushedImageDigest({
      image,
      repository,
      runtime: "docker",
      execute: async () => ({ stdout: output }),
    }),
  ).resolves.toBe("sha256:published");
});

test("rejects output without a digest for the requested repository", async () => {
  await expect(
    readPushedImageDigest({
      image: "ghcr.io/eliware/gluster:11.2",
      repository: "ghcr.io/eliware/gluster",
      runtime: "docker",
      execute: async () => ({ stdout: "ghcr.io/eliware/other@sha256:wrong\n" }),
    }),
  ).rejects.toThrow("could not determine pushed digest for ghcr.io/eliware/gluster:11.2");
});
