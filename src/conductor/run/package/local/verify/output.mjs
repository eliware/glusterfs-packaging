const metadataFiles = new Set([
  ".candidate-manifest.json",
  ".candidate-ready.json",
  "build.log",
  "build-proof.json",
  "build-proof.json.asc",
  "bundle.json",
  "result.json",
]);

const safePath = (value) =>
  typeof value === "string" &&
  !value.startsWith("/") &&
  !value.includes("\\") &&
  value.split("/").every((part) => part && part !== "." && part !== "..");

export default function verifyPackageBuildOutput({ files, bundle, expected, proof }) {
  if (bundle?.schema !== 1) throw new Error("direct package build manifest schema is unsupported");
  if (!Array.isArray(files) || !Array.isArray(bundle?.files))
    throw new Error("direct package build manifest has no file list");
  for (const name of ["request_id", "lane", "attempt"])
    if (bundle[name] !== expected[name])
      throw new Error(`direct package build manifest ${name} does not match the request`);
  const byName = new Map(files.map((file) => [file.name, file]));
  if (byName.size !== files.length)
    throw new Error("direct package build contains duplicate paths");
  const expectedNames = new Set();
  for (const entry of bundle.files) {
    if (!safePath(entry.path) || expectedNames.has(entry.path))
      throw new Error("direct package build manifest contains an unsafe or duplicate path");
    expectedNames.add(entry.path);
    const actual = byName.get(entry.path);
    if (!actual || actual.data.length !== entry.size || actual.sha256 !== entry.sha256)
      throw new Error(`direct package build manifest file does not match: ${entry.path}`);
  }
  const actualNames = new Set([...byName.keys()].filter((name) => !metadataFiles.has(name)));
  if (
    actualNames.size !== expectedNames.size ||
    [...actualNames].some((name) => !expectedNames.has(name))
  )
    throw new Error("direct package build output contains unlisted files");
  for (const name of metadataFiles)
    if (!byName.has(name)) throw new Error(`direct package build metadata is missing: ${name}`);
  if (
    JSON.stringify(JSON.parse(byName.get("build-proof.json").data.toString("utf8"))) !==
    JSON.stringify(proof)
  )
    throw new Error("direct package build proof does not match the build");
  if (!byName.get("build-proof.json.asc").data.length)
    throw new Error("direct package build proof signature is empty");
  return { fileCount: expectedNames.size };
}
