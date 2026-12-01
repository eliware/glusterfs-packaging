export default async function hashProvenanceFile({
  label,
  file,
  publicPath = label,
  readFile,
  stat,
  createHash,
}) {
  const info = await stat(file);
  if (!info.isFile()) throw new Error(`${label} is not a file: ${file}`);
  const contents = await readFile(file);
  const hash = createHash("sha256");
  hash.update(contents);
  return { label, path: publicPath, sha256: hash.digest("hex"), size: contents.byteLength };
}
