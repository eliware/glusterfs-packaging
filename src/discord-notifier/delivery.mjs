import selectDestinations from "./destinations.mjs";
import { sendMessage } from "@eliware/discord-webhook";
import { default as env } from "../lib/env.mjs";

export default async function deliverNotification(
  body,
  { readEnv = env, send = sendMessage, warn = console.warn } = {},
) {
  const destinations = selectDestinations(readEnv);
  if (destinations.length === 0) return false;
  const results = await Promise.all(
    destinations.map(async (url) => {
      try {
        const response = await send({ url, body });
        if (!response.ok) throw new Error(`webhook returned HTTP ${response.status}`);
        return true;
      } catch {
        warn("[conductor] webhook notification failed");
        return false;
      }
    }),
  );
  return results.some(Boolean);
}
