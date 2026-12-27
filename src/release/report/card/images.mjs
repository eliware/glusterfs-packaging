import escapeHtml from "./escape-html.mjs";

export default function formatReleaseImageField(platforms) {
  const lines = platforms.flatMap((platform) =>
    platform.images.map(
      (item) =>
        `${escapeHtml(platform.label)}: ${escapeHtml(item.image)}${item.url ? ` ([GHCR](${escapeHtml(item.url)}))` : ""}`,
    ),
  );
  return lines.length ? lines.join("\n") : "No artifacts";
}
