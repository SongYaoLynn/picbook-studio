import { describe, expect, it } from 'vitest';
import { getPreviewPageNumbers } from './preview';

describe('getPreviewPageNumbers', () => {
  it('returns all page numbers when the output has four or fewer pages', () => {
    expect(getPreviewPageNumbers(4)).toEqual([1, 2, 3, 4]);
  });

  it('caps preview page numbers at four by default', () => {
    expect(getPreviewPageNumbers(12)).toEqual([1, 2, 3, 4]);
  });

  it('uses a custom limit when provided', () => {
    expect(getPreviewPageNumbers(12, 2)).toEqual([1, 2]);
  });

  it('returns an empty list for invalid page counts', () => {
    expect(getPreviewPageNumbers(0)).toEqual([]);
  });

  it.each([
    ['zero', 0],
    ['negative', -1],
    ['fractional', 2.5],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
  ])('returns an empty list when maxPages is %s', (_label, maxPages) => {
    expect(getPreviewPageNumbers(12, maxPages)).toEqual([]);
  });
});
