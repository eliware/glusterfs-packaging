import { open, rename } from "node:fs/promises";
import { randomUUID } from "node:crypto";

export default async function durableWrite(file, contents, dependencies = {}) {
  const {
    openFile = open,
    move = rename,
    processId = process.pid,
    createId = randomUUID,
  } = dependencies;
  const temporary = `${file}.${processId}.${createId()}.tmp`;
  const handle = await openFile(temporary, "w");
  try {
    await handle.writeFile(contents);
    await handle.sync();
  } finally {
    await handle.close();
  }
  await move(temporary, file);
}
