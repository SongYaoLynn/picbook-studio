import type { BookletPlan, BookletSettings, PaddingMode } from '../../types/booklet';

export class BookletPlanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BookletPlanError';
  }
}

export function getPaddingPageCount(pageCount: number, paddingMode: PaddingMode): number {
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    throw new BookletPlanError('这个 PDF 没有可处理的页面。');
  }

  const remainder = pageCount % 4;

  if (remainder === 0) {
    return 0;
  }

  if (paddingMode === 'strict') {
    throw new BookletPlanError('严格模式下，PDF 页数必须是 4 的倍数。');
  }

  return 4 - remainder;
}

export function createBookletPlan(originalPageCount: number, settings: BookletSettings): BookletPlan {
  const paddingPageCount = getPaddingPageCount(originalPageCount, settings.paddingMode);
  const paddedPageCount = originalPageCount + paddingPageCount;
  const spreads: BookletPlan['spreads'] = [];

  let low = 1;
  let high = paddedPageCount;
  let outputPageNumber = 1;

  while (low < high) {
    spreads.push(createSpread(outputPageNumber, high, low, originalPageCount, settings.rotateEvenPages));
    outputPageNumber += 1;
    low += 1;
    high -= 1;

    spreads.push(createSpread(outputPageNumber, low, high, originalPageCount, settings.rotateEvenPages));
    outputPageNumber += 1;
    low += 1;
    high -= 1;
  }

  return {
    originalPageCount,
    paddingPageCount,
    paddedPageCount,
    outputPageCount: spreads.length,
    spreads,
  };
}

function createSpread(
  outputPageNumber: number,
  leftPage: number,
  rightPage: number,
  originalPageCount: number,
  rotateEvenPages: boolean,
): BookletPlan['spreads'][number] {
  return {
    outputPageNumber,
    left: {
      side: 'left',
      sourcePageNumber: normalizeSourcePage(leftPage, originalPageCount),
    },
    right: {
      side: 'right',
      sourcePageNumber: normalizeSourcePage(rightPage, originalPageCount),
    },
    rotate: rotateEvenPages && outputPageNumber % 2 === 0,
  };
}

function normalizeSourcePage(pageNumber: number, originalPageCount: number): number | null {
  return pageNumber <= originalPageCount ? pageNumber : null;
}
