export function getPreviewPageNumbers(outputPageCount: number, maxPages = 4): number[] {
  if (
    !Number.isInteger(outputPageCount) ||
    outputPageCount < 1 ||
    !Number.isInteger(maxPages) ||
    maxPages < 1
  ) {
    return [];
  }

  const count = Math.min(outputPageCount, maxPages);
  return Array.from({ length: count }, (_, index) => index + 1);
}
