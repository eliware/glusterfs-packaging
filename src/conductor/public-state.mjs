const localFields = new Set(["candidate", "candidate_dir", "build_log", "workspace_dir", "log"]);

export default function createPublicState(value) {
  if (Array.isArray(value)) return value.map(createPublicState);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !localFields.has(key))
      .map(([key, item]) => [
        key,
        key === "error" && typeof item === "string"
          ? "The operation failed. See the local conductor logs."
          : createPublicState(item),
      ]),
  );
}
