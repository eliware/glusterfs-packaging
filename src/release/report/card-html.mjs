function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
function fieldValue(lines, empty = "No artifacts") {
  return lines.length ? lines.join("\n") : empty;
}
export default function buildReleaseCardHtml({
  data,
  baseUrl,
  status,
  statusColor,
  logoData,
  runId,
  successful,
  resultCount,
  packageCount,
  images,
}) {
  const rows = data.platforms
    .map((platform) => {
      const packageText = platform.packages.length
        ? platform.packages
            .map((item) => `${item.format} ${item.channel} ${item.version}`)
            .join(" · ")
        : "—";
      const imageText = platform.images.length ? `${platform.images.length} passed` : "—";
      return `<div class="row"><div>${platform.failures.length ? "✕" : "✓"} ${escapeHtml(platform.label)}</div><div>${packageText}</div><div>${imageText}</div></div>`;
    })
    .join("");
  const packageFields = data.platforms.flatMap((platform) =>
    platform.packages.map((item) => {
      const link = item.provenance
        ? `${baseUrl}${item.provenance.startsWith("/") ? item.provenance : `/${item.provenance}`}`
        : "";
      return `${escapeHtml(platform.label)}: ${escapeHtml(item.format)} ${escapeHtml(item.channel)} ${escapeHtml(item.version)}${link ? ` ([provenance](${link}))` : ""}`;
    }),
  );
  const imageFields = data.platforms.flatMap((platform) =>
    platform.images.map(
      (item) =>
        `${escapeHtml(platform.label)}: ${escapeHtml(item.image)}${item.url ? ` ([GHCR](${escapeHtml(item.url)}))` : ""}`,
    ),
  );
  const fields = [
    {
      name: "Operating systems",
      value: fieldValue(
        data.platforms.map(
          (platform) => `${platform.failures.length ? "✕" : "✓"} ${platform.label}`,
        ),
      ),
    },
    { name: "Packages", value: fieldValue(packageFields) },
    { name: "Images", value: fieldValue(imageFields) },
    {
      name: "Validation",
      value: `${data.validation.passed}/${data.validation.total || 0} checks passed`,
    },
  ];
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  body { margin: 0; width: 1200px; height: 630px; color: #f4f8ff; background: #08111f; font-family: Inter, ui-sans-serif, system-ui, sans-serif; }
  .card { height: 100%; padding: 54px 64px; background: radial-gradient(circle at 88% 12%, #17446c 0, #0d2038 32%, #08111f 72%); position: relative; overflow: hidden; }
  .card::after { content: ""; position: absolute; width: 520px; height: 520px; right: -180px; bottom: -240px; border: 1px solid rgba(85,214,138,.35); border-radius: 50%; box-shadow: 0 0 0 36px rgba(85,214,138,.04), 0 0 0 72px rgba(85,214,138,.03); }
  .brand { display: flex; align-items: center; gap: 18px; position: relative; z-index: 1; }
  .brand img { width: 44px; height: 44px; object-fit: contain; }
  .eyebrow { color: #8fb7dc; font-size: 18px; letter-spacing: .18em; text-transform: uppercase; }
  h1 { margin: 30px 0 8px; font-size: 48px; line-height: 1.05; letter-spacing: -.03em; position: relative; z-index: 1; }
  .subtitle { color: #b7cbe0; font-size: 21px; position: relative; z-index: 1; }
  .stamp { position: absolute; top: 54px; right: 74px; border: 3px solid ${statusColor}; color: ${statusColor}; border-radius: 999px; padding: 13px 20px; font-weight: 900; letter-spacing: .08em; font-size: 16px; transform: rotate(4deg); z-index: 2; box-shadow: 0 0 0 5px rgba(85,214,138,.08), 0 8px 24px rgba(0,0,0,.22); }
  .stats { display: flex; gap: 16px; margin-top: 24px; position: relative; z-index: 1; }
  .stat { min-width: 170px; padding: 10px 18px; border: 1px solid rgba(143,183,220,.25); border-radius: 12px; background: rgba(13,32,56,.7); }
  .stat strong { display: block; font-size: 24px; color: #55d68a; }
  .stat span { color: #a9c1d9; font-size: 14px; }
  .matrix { margin-top: 22px; border: 1px solid rgba(143,183,220,.25); border-radius: 14px; overflow: hidden; position: relative; z-index: 1; background: rgba(8,17,31,.55); }
  .matrix-head, .row { display: grid; grid-template-columns: 1.35fr 1.55fr 1fr; }
  .matrix-head { color: #8fb7dc; text-transform: uppercase; letter-spacing: .12em; font-size: 13px; background: rgba(23,68,108,.55); }
  .matrix-head div, .row div { padding: 5px 16px; border-right: 1px solid rgba(143,183,220,.15); }
  .matrix-head div { padding-top: 7px; padding-bottom: 7px; }
  .matrix-head div:last-child, .row div:last-child { border-right: 0; }
  .row { color: #e7f0fb; font-size: 14px; border-top: 1px solid rgba(143,183,220,.13); }
  .row div:nth-child(2), .row div:nth-child(3) { color: #b7cbe0; }
  .footer { position: absolute; left: 64px; right: 64px; bottom: 24px; display: flex; justify-content: space-between; color: #7797b7; font-size: 13px; z-index: 1; }
</style></head><body><main class="card">
  <div class="stamp">${status}</div>
  <div class="brand"><img src="${logoData}" alt="Eliware"><div><div class="eyebrow">Eliware · Release Conductor</div><div style="font-size:20px;font-weight:700">GlusterFS packaging</div></div></div>
  <h1>Verified multi-platform release</h1>
  <div class="subtitle">Run ${escapeHtml(runId)} · ${escapeHtml(data.versions.join(" · ") || "release metadata")}</div>
  <div class="stats"><div class="stat"><strong>${successful}/${resultCount}</strong><span>lanes successful</span></div><div class="stat"><strong>${packageCount}</strong><span>package lanes</span></div><div class="stat"><strong>${images}</strong><span>container images</span></div><div class="stat"><strong>${data.validation.passed}/${data.validation.total}</strong><span>checks passed</span></div></div>
  <section class="matrix"><div class="matrix-head"><div>Operating system</div><div>Packages</div><div>Images</div></div>${rows}</section>
  <div class="footer"><span>glusterfs.eliware.org</span><span>Immutable artifacts · signed provenance</span></div>
</main></body></html>`;

  return { html, fields };
}
