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
          if (value.log_file) {
            try {
              const contents = await read(value.log_file, "utf8");
              value.log = `${contents.split(/\r?\n/).filter(Boolean).length}`;
            } catch {}
          }
          return value;
        }),
    );
  } catch {
    return [];
  }
}
