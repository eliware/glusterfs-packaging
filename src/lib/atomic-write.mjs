import { writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
export default async function atomicWrite(file, contents) {
  const temporary = `${file}.${process.pid}.${randomUUID()}.next`;
  await writeFile(temporary, contents);
  await import("node:fs/promises").then(({ rename }) => rename(temporary, file));
}
