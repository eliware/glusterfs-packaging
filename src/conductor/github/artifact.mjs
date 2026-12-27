export default function createArtifactDownloader({
  request,
  repository,
  api,
  maximumBytes = 1024 ** 3,
}) {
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
    const contentLength = Number(archive.headers?.get?.("content-length"));
    if (Number.isFinite(contentLength) && contentLength > maximumBytes)
      throw new Error("GitHub Actions artifact archive exceeds the size limit");
    if (!archive.body) throw new Error("GitHub Actions artifact archive has no response body");
    const chunks = [];
    let size = 0;
    for await (const chunk of archive.body) {
      const bytes = Buffer.from(chunk);
      size += bytes.length;
      if (size > maximumBytes)
        throw new Error("GitHub Actions artifact archive exceeds the size limit");
      chunks.push(bytes);
    }
    return { bytes: Buffer.concat(chunks, size), artifact };
  };
}
