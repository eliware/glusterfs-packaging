function withoutGenerated(value) {
  if (!value) return null;
  const copy = JSON.parse(JSON.stringify(value));
  delete copy.generated;
  return copy;
}

export default function catalogNeedsRepair({ catalog, stable, validation }) {
  return !(
    JSON.stringify(withoutGenerated(stable.validation)) ===
      JSON.stringify(withoutGenerated(validation)) &&
    JSON.stringify(withoutGenerated(catalog.stable?.validation)) ===
      JSON.stringify(withoutGenerated(validation))
  );
}
