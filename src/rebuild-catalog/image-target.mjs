export default function imageTarget({ candidate, distribution, version, source }) {
  if (!candidate || !distribution || !version || !source?.commit || source.commit === "unknown")
    return null;
  return JSON.stringify([candidate, distribution, version, source.commit]);
}
