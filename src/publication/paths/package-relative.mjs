import path from "node:path";
export default function packagePublicationRelativePath({
  packageFormat,
  distribution,
  suite,
  channel = "stable",
  candidate,
}) {
  if (!packageFormat) throw new Error("package format is required");
  if (!distribution) throw new Error("package distribution is required");
  if (channel === "preview" && !candidate) throw new Error("preview candidate is required");
  const suffix = channel === "preview" ? ["previews", candidate] : ["stable"];
  if (packageFormat === "rpm") return path.posix.join("el10", "x86_64", ...suffix);
  if (packageFormat === "deb" && suite)
    return path.posix.join(distribution, suite, "amd64", ...suffix);
  throw new Error(`unsupported package publication: ${packageFormat}/${distribution}`);
}
