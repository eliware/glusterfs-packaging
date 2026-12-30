export default function validateFields(runId, requestId, lane, distribution, stage) {
  for (const id of [runId, requestId])
    if (typeof id !== "string" || !/^\d+$/.test(id))
      throw new Error("Each smoke run and request ID must be a decimal string.");
  for (const field of [lane, distribution, stage])
    if (typeof field !== "string" || !/^[a-z0-9](?:[a-z0-9._-]{0,61}[a-z0-9])?$/i.test(field))
      throw new Error("Smoke identity labels must use safe characters and fit in 63 characters.");
}
