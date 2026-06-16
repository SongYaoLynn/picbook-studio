import { describe, expect, it } from 'vitest';
import { defaultBookletSettings } from '../../types/booklet';
import { createBookletPlan, getPaddingPageCount } from './pagination';

describe('getPaddingPageCount', () => {
  it('returns zero when the page count is already divisible by 4', () => {
    expect(getPaddingPageCount(8, 'auto')).toBe(0);
  });

  it('pads to the next multiple of 4', () => {
    expect(getPaddingPageCount(5, 'auto')).toBe(3);
    expect(getPaddingPageCount(6, 'auto')).toBe(2);
    expect(getPaddingPageCount(7, 'auto')).toBe(1);
  });

  it('rejects non-positive page counts', () => {
    expect(() => getPaddingPageCount(0, 'auto')).toThrow('这个 PDF 没有可处理的页面。');
  });

  it('rejects strict mode when the page count is not divisible by 4', () => {
    expect(() => getPaddingPageCount(5, 'strict')).toThrow('严格模式下，PDF 页数必须是 4 的倍数。');
  });
});

describe('createBookletPlan', () => {
  it('creates the expected 8-page booklet order', () => {
    const plan = createBookletPlan(8, defaultBookletSettings);

    expect(plan.paddingPageCount).toBe(0);
    expect(plan.paddedPageCount).toBe(8);
    expect(plan.outputPageCount).toBe(4);
    expect(plan.spreads.map((spread) => [spread.left.sourcePageNumber, spread.right.sourcePageNumber])).toEqual([
      [8, 1],
      [2, 7],
      [6, 3],
      [4, 5],
    ]);
    expect(plan.spreads.map((spread) => spread.rotate)).toEqual([false, true, false, true]);
  });

  it('creates the expected 12-page booklet order', () => {
    const plan = createBookletPlan(12, defaultBookletSettings);

    expect(plan.spreads.map((spread) => [spread.left.sourcePageNumber, spread.right.sourcePageNumber])).toEqual([
      [12, 1],
      [2, 11],
      [10, 3],
      [4, 9],
      [8, 5],
      [6, 7],
    ]);
  });

  it('represents appended blank pages as null source pages', () => {
    const plan = createBookletPlan(5, defaultBookletSettings);

    expect(plan.paddingPageCount).toBe(3);
    expect(plan.paddedPageCount).toBe(8);
    expect(plan.spreads.map((spread) => [spread.left.sourcePageNumber, spread.right.sourcePageNumber])).toEqual([
      [null, 1],
      [2, null],
      [null, 3],
      [4, 5],
    ]);
  });

  it('can disable even output page rotation', () => {
    const plan = createBookletPlan(8, {
      ...defaultBookletSettings,
      rotateEvenPages: false,
    });

    expect(plan.spreads.map((spread) => spread.rotate)).toEqual([false, false, false, false]);
  });
});
