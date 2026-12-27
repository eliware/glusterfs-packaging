import { readFile as readFileText } from "node:fs/promises";

export default async function readImagePublicationCredentials({
  env,
  run,
  readFile = readFileText,
}) {
  let user = env("GHCR_USER");
  let token;
  if (env("GHCR_TOKEN_FILE")) {
    token = (await readFile(env("GHCR_TOKEN_FILE"), "utf8")).trim();
    user ||= "eliware";
  } else {
    user ||= (await run("gh", ["api", "user", "--jq", ".login"], { capture: true })).stdout.trim();
    token = (await run("gh", ["auth", "token"], { capture: true, sensitive: true })).stdout.trim();
  }
  return { user, token };
}
