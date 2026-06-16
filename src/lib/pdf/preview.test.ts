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
});
