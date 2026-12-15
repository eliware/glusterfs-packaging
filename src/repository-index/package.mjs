export default function packageMetadata(name) {
  if (name.endsWith(".rpm")) return { format: "rpm", filename: name };
  if (name.endsWith(".deb")) return { format: "deb", filename: name };
  return undefined;
}
