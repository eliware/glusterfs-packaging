import { rm } from "node:fs/promises";
export default async function remove(target) {
  await rm(target, { recursive: true, force: true });
}
