const short = (value = "") => String(value).slice(0, 12);

export default function packageRow(result) {
  const build = result.build || {};
  return {
    format: String(build.package_format || "package").toUpperCase(),
    channel: build.channel || "unknown",
    version: build.version || build.package_version || "unknown",
    commit: short(build.source_commit || result.source_commit),
    provenance: result.package?.provenance || "",
  };
}
