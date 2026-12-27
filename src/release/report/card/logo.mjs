import { readFile } from "node:fs/promises";

export default async function readReleaseLogo(read = readFile) {
  const logo = await read(new URL("../../../../assets/eliware-brand.svg", import.meta.url));
  return `data:image/svg+xml;base64,${logo.toString("base64")}`;
}
