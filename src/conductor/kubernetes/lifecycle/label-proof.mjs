import addProof from "./smoke-result.mjs";
import validateImageLabels from "../../../image/labels/validate.mjs";

export default function recordImageLabelProof({
  smokeValidation,
  pinned,
  expectedLabels,
  actualLabels,
}) {
  const digest = pinned.split("@")[1];
  if (!/^sha256:[a-f0-9]{64}$/.test(digest || ""))
    throw new Error("Smoke-3 staged image has no verified digest");
  validateImageLabels(actualLabels, expectedLabels);
  const imageLabelProof = {
    status: "passed",
    digest,
    fields: Object.keys(expectedLabels),
    values: { ...expectedLabels },
  };
  return addProof(smokeValidation, imageLabelProof);
}
