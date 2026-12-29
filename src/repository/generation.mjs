import path from "node:path";

export default async function readPublishedGeneration({ root, list, read }) {
  let generation = "unknown";
  try {
    const generations = await list(path.join(root, ".generations"));
    generation =
      generations
        .filter((name) => /^\d{8}T[^-]+-.+$/.test(name))
        .sort()
        .at(-1) || generation;
  } catch {
    // Keep the default when generation data is unavailable.
  }
  try {
    const active = JSON.parse(
      await read(path.join(root, "metadata", "active-generation.json"), "utf8"),
    );
    if (generation === "unknown" || /^\d+$/.test(active.generation))
      generation = active.generation || generation;
  } catch {
    // The Git snapshot remains useful when generation metadata is missing.
  }
  return generation;
}
