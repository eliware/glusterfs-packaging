import { expect, jest, test } from "@jest/globals";
import createArtifactDownloader from "../../../src/conductor/github/artifact.mjs";

const base = "https://api.github.com";
const repository = "eliware/glusterfs-packaging";
const jsonResponse = (payload) => ({ json: async () => payload });
const download = (request) => createArtifactDownloader({ request, repository, api: base });

test("downloads one matching unexpired artifact archive", async () => {
  const bytes = Buffer.from("zip-bytes");
  const request = jest
    .fn()
    .mockResolvedValueOnce(
      jsonResponse({
        artifacts: [
          { name: "candidate", expired: true },
          {
            name: "candidate",
            expired: false,
            id: 456,
            archive_download_url: `${base}/repos/${repository}/actions/artifacts/456/zip`,
          },
        ],
      }),
    )
    .mockResolvedValueOnce({ arrayBuffer: async () => bytes });
  await expect(download(request)({ runId: 123, name: "candidate" })).resolves.toMatchObject({
    bytes,
    artifact: { id: 456, expired: false },
  });
  expect(request).toHaveBeenLastCalledWith(
    `${base}/repos/${repository}/actions/artifacts/456/zip`,
    expect.objectContaining({ headers: { Accept: "application/vnd.github+json" } }),
  );
});

test("rejects missing, ambiguous, or unexpected artifact archives", async () => {
  await expect(
    download(jest.fn(async () => jsonResponse({})))({ runId: 1, name: "candidate" }),
  ).rejects.toThrow("missing or ambiguous");
  await expect(
    download(jest.fn(async () => jsonResponse({ artifacts: [] })))({ runId: 1, name: "candidate" }),
  ).rejects.toThrow("missing or ambiguous");
  await expect(
    download(
      jest.fn(async () =>
        jsonResponse({ artifacts: [{ name: "candidate" }, { name: "candidate" }] }),
      ),
    )({ runId: 1, name: "candidate" }),
  ).rejects.toThrow("missing or ambiguous");
  await expect(
    download(
      jest.fn(async () =>
        jsonResponse({
          artifacts: [
            {
              id: 4,
              name: "candidate",
              archive_download_url: "https://attacker.test/archive.zip",
            },
          ],
        }),
      ),
    )({ runId: 1, name: "candidate" }),
  ).rejects.toThrow("unexpected artifact archive URL");
});
