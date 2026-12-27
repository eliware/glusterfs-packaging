import formatReleasePackageField from "./packages.mjs";
import formatReleaseImageField from "./images.mjs";

export default function buildReleaseCardFields({ data, baseUrl }) {
  return [
    {
      name: "Operating systems",
      value:
        data.platforms
          .map((platform) => `${platform.failures.length ? "✕" : "✓"} ${platform.label}`)
          .join("\n") || "No artifacts",
    },
    { name: "Packages", value: formatReleasePackageField(data.platforms, baseUrl) },
    { name: "Images", value: formatReleaseImageField(data.platforms) },
    {
      name: "Validation",
      value: `${data.validation.passed}/${data.validation.total || 0} checks passed`,
    },
  ];
}
