import { access } from "node:fs/promises";
export default async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}
