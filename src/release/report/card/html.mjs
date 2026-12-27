import escapeHtml from "./escape-html.mjs";
import renderReleaseCardPlatformRows from "./platform-rows.mjs";
import releaseCardStyles from "./styles.mjs";
export default function buildReleaseCardHtml({
  data,
  status,
  statusColor,
  logoData,
  runId,
  successful,
  resultCount,
  packageCount,
  images,
}) {
  const rows = renderReleaseCardPlatformRows(data.platforms);
  const styles = releaseCardStyles(statusColor);
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><style>${styles}</style></head><body><main class="card">
  <div class="stamp">${status}</div>
  <div class="brand"><img src="${logoData}" alt="eliware"><div><div class="eyebrow">eliware · Release Conductor</div><div style="font-size:20px;font-weight:700">GlusterFS packaging</div></div></div>
  <h1>Verified multi-platform release</h1>
  <div class="subtitle">Run ${escapeHtml(runId)} · ${escapeHtml(data.versions.join(" · ") || "release metadata")}</div>
  <div class="stats"><div class="stat"><strong>${successful}/${resultCount}</strong><span>lanes successful</span></div><div class="stat"><strong>${packageCount}</strong><span>package lanes</span></div><div class="stat"><strong>${images}</strong><span>container images</span></div><div class="stat"><strong>${data.validation.passed}/${data.validation.total}</strong><span>checks passed</span></div></div>
  <section class="matrix"><div class="matrix-head"><div>Operating system</div><div>Packages</div><div>Images</div></div>${rows}</section>
  <div class="footer"><span>glusterfs.eliware.org</span><span>Immutable artifacts · signed provenance</span></div>
</main></body></html>`;

  return html;
}
