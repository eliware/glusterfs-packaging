export default function verifyRpmChecksums(files) {
  const actual = files
    .filter((file) => file.name.endsWith(".rpm"))
    .map((file) => file.sha256 + "  " + file.name)
    .sort();
  const sums = files
    .find((file) => file.name === "SHA256SUMS")
    .data.toString()
    .trim()
    .split("\n")
    .sort();
  if (!actual.length || JSON.stringify(actual) !== JSON.stringify(sums))
    throw new Error("Local RPM checksums do not match");
}
