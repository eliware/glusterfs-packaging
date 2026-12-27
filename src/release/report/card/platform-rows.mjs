import escapeHtml from "./escape-html.mjs";

export default function renderReleaseCardPlatformRows(platforms) {
  return platforms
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
}
