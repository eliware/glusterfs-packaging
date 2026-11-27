import { readdir } from "node:fs/promises";
import path from "node:path";
export default async function files(directory, predicate = () => true) {
  return (await readdir(directory, { withFileTypes: true }))
    .filter(predicate)
    .map((entry) => path.join(directory, entry.name));
}
