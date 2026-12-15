import pathError from "./error.mjs";

export default function hashFile(file, createHash, createReadStream) {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(file);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.once("error", (error) => reject(pathError("hash repository file", file, error)));
    stream.once("end", () => resolve(hash.digest("hex")));
  });
}
