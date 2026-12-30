import path from "node:path";
import required from "./required.mjs";
export default async function readWorkerTls(worker, index, id, readFile) {
  const tls = {};
  for (const name of ["caFile", "certFile", "keyFile"]) {
    const value = required(worker, name, index);
    if (!path.isAbsolute(value) || value.includes(",") || /[\r\n]/.test(value))
      throw new Error(`build worker ${id} ${name} must be an absolute file path`);
    try {
      await readFile(value);
    } catch (error) {
      throw new Error(`build worker ${id} ${name} must be readable`, { cause: error });
    }
    tls[name] = value;
  }
  return tls;
}
