export default function validateImageLabels(actual, expected) {
  const missing = [];
  const mismatched = [];
  for (const [name, value] of Object.entries(expected)) {
    if (!(name in actual)) missing.push(name);
    else if (String(actual[name]) !== String(value))
      mismatched.push({ name, expected: value, actual: actual[name] });
  }
  if (missing.length || mismatched.length) {
    const details = [
      missing.length ? `missing=${missing.join(",")}` : "",
      mismatched.length ? `mismatched=${mismatched.map(({ name }) => name).join(",")}` : "",
    ]
      .filter(Boolean)
      .join(" ");
    throw new Error(`image labels failed validation: ${details}`);
  }
  return actual;
}
