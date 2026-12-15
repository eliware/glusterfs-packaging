export default async function removeChildren(directory, keep, { list, remove }) {
  for (const entry of await list(directory, { withFileTypes: true })) {
    if (!keep.has(entry.name))
      await remove(`${directory}/${entry.name}`, { recursive: true, force: true });
  }
}
