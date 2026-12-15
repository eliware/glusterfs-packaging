import path from "node:path";

export default function localCandidatePackageDir({
  format,
  candidateDir,
  distribution,
  suite,
  version,
}) {
  if (format === "rpm") return path.join(candidateDir, "rpm");
  if (format === "deb")
    return path.join(candidateDir, "deb", distribution, suite, "amd64", version);
  throw new Error(`unsupported package format: ${format}`);
}
