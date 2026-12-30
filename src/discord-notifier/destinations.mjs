export default function destinations(readEnv) {
  const parse = (value) => [
    ...new Set(
      String(value || "")
        .split(",")
        .map((url) => url.trim())
        .filter(Boolean),
    ),
  ];
  const primary = parse(readEnv("CONDUCTOR_DISCORD_WEBHOOK", ""));
  return primary.length ? primary : parse(readEnv("DISCORD_WEBHOOK", ""));
}
