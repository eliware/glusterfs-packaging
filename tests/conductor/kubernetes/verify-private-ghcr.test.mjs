import { expect, jest, test } from "@jest/globals";
import verifyPrivateGhcr from "../../../src/conductor/kubernetes/verify-private-ghcr.mjs";

const response = (value, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => value,
});
const input = {
  repository: "ghcr.io/eliware/gluster-staging",
  tokenFile: "/secrets/github-token",
  readFile: jest.fn(async () => "token\n"),
  fetchImpl: jest.fn(async () => response({ package_type: "container", visibility: "private" })),
};

test("confirms the exact GHCR package is private", async () => {
  await expect(verifyPrivateGhcr(input)).resolves.toBe(true);
  expect(input.fetchImpl).toHaveBeenCalledWith(
    "https://api.github.com/orgs/eliware/packages/container/gluster-staging",
    expect.objectContaining({
      headers: expect.objectContaining({ Authorization: "Bearer token" }),
    }),
  );
});

test("stops when credentials, package lookup, or visibility cannot be verified", async () => {
  await expect(verifyPrivateGhcr({ ...input, tokenFile: "" })).rejects.toThrow("token file");
  await expect(verifyPrivateGhcr({ ...input, readFile: async () => "" })).rejects.toThrow("empty");
  await expect(
    verifyPrivateGhcr({ ...input, fetchImpl: async () => response({}, 404) }),
  ).rejects.toThrow("HTTP 404");
  await expect(
    verifyPrivateGhcr({
      ...input,
      fetchImpl: async () => response({ visibility: "public", package_type: "container" }),
    }),
  ).rejects.toThrow("must be private");
  await expect(
    verifyPrivateGhcr({
      ...input,
      fetchImpl: async () => response({ visibility: "private", package_type: "npm" }),
    }),
  ).rejects.toThrow("must be private");
});

test("rejects package names outside the eliware GHCR namespace", async () => {
  await expect(verifyPrivateGhcr({ ...input, repository: "ghcr.io/other/image" })).rejects.toThrow(
    "separate eliware GHCR package",
  );
  await expect(
    verifyPrivateGhcr({ ...input, repository: "ghcr.io/eliware/../image" }),
  ).rejects.toThrow("separate eliware GHCR package");
});

test.each([
  "alma10-gluster",
  "centos10-gluster",
  "debian12-gluster",
  "glusterfs-packaging",
  "oracle10-gluster",
  "rocky10-gluster",
  "ubuntu24-gluster",
])("rejects release package %s as a staging target", async (name) => {
  await expect(
    verifyPrivateGhcr({ ...input, repository: `ghcr.io/eliware/${name}` }),
  ).rejects.toThrow("release package");
});

test("uses the default fetch service when credentials fail first", async () => {
  await expect(
    verifyPrivateGhcr({
      repository: input.repository,
      tokenFile: "",
      readFile: input.readFile,
    }),
  ).rejects.toThrow("token file");
});
