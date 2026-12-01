import path from "node:path";

export default function packageSmoke2Directory({ lane, packageRoot, candidateRoot }) {
  if (!candidateRoot || lane.format === "rpm")
    return lane.format === "rpm" && candidateRoot ? path.join(packageRoot, "rpm") : packageRoot;
  return path.join(packageRoot, "deb", lane.distribution, lane.suite, "amd64", lane.version);
}
