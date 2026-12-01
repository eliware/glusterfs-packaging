import path from "node:path";

export default async function rotateBackupGenerations({ root, retention, mkdir, remove, move }) {
  await mkdir(root, { recursive: true });
  await remove(path.join(root, String(retention)), { recursive: true, force: true });
  for (let generation = retention - 1; generation >= 1; generation -= 1) {
    const source = path.join(root, String(generation));
    const destination = path.join(root, String(generation + 1));
    try {
      await move(source, destination);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
}
