import withLogCount from "./log-count.mjs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

export default async function readStatusReports({
  directory,
  readDirectory = readdir,
  read = readFile,
  join = path.join,
}) {
  try {
    return await Promise.all(
      (await readDirectory(directory))
        .filter((name) => name.endsWith(".json"))
        .map(async (name) => {
          const value = JSON.parse(await read(join(directory, name), "utf8"));
          return withLogCount(value, read);
        }),
    );
  } catch {
    return [];
  }
}
