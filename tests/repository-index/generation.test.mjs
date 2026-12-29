import { test, expect, jest } from "@jest/globals";
import generationDirectory from "../../src/repository-index/generation.mjs";
const dir = { isDirectory: () => true, isSymbolicLink: () => false };
const file = "/repo/el10/x86_64/stable";
const target = "../../.generations/run/el10/x86_64/11.2";
const check = (link, inspect = jest.fn(() => dir), input = file) =>
  generationDirectory("/repo", input, inspect, async () => link);
test("accepts generation directories and rejects unsafe aliases", async () => {
  await expect(check(target)).resolves.toBe(dir);
  await expect(check(target, undefined, file.replace("stable", "11.2"))).resolves.toBe(dir);
  for (const bad of [
    "../../outside",
    "../../.generations/bad.id/x",
    target + "/../11.2",
    target.replace("11.2", "other"),
    target.replace("el10", "el9"),
  ])
    await expect(check(bad)).rejects.toThrow("symbolic link");
  await expect(check(target, undefined, "/repo/other")).rejects.toThrow("symbolic link");
  await expect(check(target, () => ({ ...dir, isDirectory: () => false }))).rejects.toThrow(
    "symbolic link",
  );
  await expect(check(target, () => ({ ...dir, isSymbolicLink: () => true }))).rejects.toThrow(
    "symbolic link",
  );
});
