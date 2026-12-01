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

export default function buildReleaseCardFields({ data, baseUrl }) {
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
  return [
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
}
