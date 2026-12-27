export default function createArtifactDownloader({ request, repository, api }) {
  return async function downloadArtifact({ runId, name, signal }) {
    const url = `${api}/repos/${repository}/actions/runs/${encodeURIComponent(runId)}/artifacts?per_page=100`;
    const response = await request(url, { signal });
    const payload = await response.json();
    const matches = (payload.artifacts || []).filter(
      (artifact) => artifact.name === name && !artifact.expired,
    );
    if (matches.length !== 1) throw new Error("GitHub Actions artifact is missing or ambiguous");
    const artifact = matches[0];
    const expectedArchive = new URL(
      `${api}/repos/${repository}/actions/artifacts/${encodeURIComponent(artifact.id)}/zip`,
    );
    const archiveUrl = new URL(artifact.archive_download_url);
    if (
      archiveUrl.origin !== expectedArchive.origin ||
      archiveUrl.pathname !== expectedArchive.pathname
    )
      throw new Error("GitHub Actions returned an unexpected artifact archive URL");
    const archive = await request(archiveUrl.toString(), {
      headers: { Accept: "application/vnd.github+json" },
      signal,
    });
    return { bytes: Buffer.from(await archive.arrayBuffer()), artifact };
  };
}
