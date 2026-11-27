export default function assertFloatingBaseImageReferences(baseImages) {
  if (!baseImages || typeof baseImages !== "object" || Array.isArray(baseImages))
    throw new Error("base image references must be an object");
  for (const [name, reference] of Object.entries(baseImages)) {
    if (typeof reference !== "string" || !reference.trim())
      throw new Error(`base image ${name} must have a tag reference`);
    if (reference.includes("@"))
      throw new Error(
        `base image ${name} must use a moving tag without a digest pin: ${reference}`,
      );
  }
}
