export default function collectCatalogImages(value, output = new Set()) {
  if (Array.isArray(value)) {
    for (const item of value) collectCatalogImages(item, output);
  } else if (value && typeof value === "object") {
    if (typeof value.reference === "string" && value.reference.startsWith("ghcr.io/"))
      output.add(value.reference);
    for (const child of Object.values(value)) collectCatalogImages(child, output);
  }
  return output;
}
