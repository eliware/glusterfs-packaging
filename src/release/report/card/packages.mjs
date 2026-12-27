import escapeHtml from "./escape-html.mjs";

export default function formatReleasePackageField(platforms, baseUrl) {
  const lines = platforms.flatMap((platform) =>
    platform.packages.map((item) => {
      const link = item.provenance
        ? `${baseUrl}${item.provenance.startsWith("/") ? item.provenance : `/${item.provenance}`}`
        : "";
      return `${escapeHtml(platform.label)}: ${escapeHtml(item.format)} ${escapeHtml(item.channel)} ${escapeHtml(item.version)}${link ? ` ([provenance](${link}))` : ""}`;
    }),
  );
  return lines.length ? lines.join("\n") : "No artifacts";
}
