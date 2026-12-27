import { default as env } from "../../lib/env.mjs";
import publishCandidate from "../candidate.mjs";
import readCandidateOptions from "./options.mjs";

export default async function runCandidateCli() {
  const options = readCandidateOptions(process.argv, env);
  await publishCandidate(options);
}
