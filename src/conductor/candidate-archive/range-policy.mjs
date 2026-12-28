export default function assertNonOverlappingRange(ranges, start, end) {
  if (ranges.some(([rangeStart, rangeEnd]) => start < rangeEnd && end > rangeStart))
    throw new Error("candidate archive local entries overlap");
}
