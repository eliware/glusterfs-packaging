export default function packageMetadata(name) {
  if (name.endsWith(".rpm")) return { format: "rpm", filename: name };

  return undefined;
}
