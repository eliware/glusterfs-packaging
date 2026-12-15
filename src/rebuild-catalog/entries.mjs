import path from "node:path";

export default async function* catalogEntries(directory, list) {
  let entries;
  try {
    entries = await list(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }
  for (const entry of entries) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) yield* catalogEntries(file, list);
    else yield { entry, file };
  }
}
