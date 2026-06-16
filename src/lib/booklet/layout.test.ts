import { describe, expect, it } from 'vitest';
import { A4_LANDSCAPE, computePagePlacement, getSlotRect } from './layout';

describe('A4_LANDSCAPE', () => {
  it('uses landscape A4 points', () => {
    expect(A4_LANDSCAPE.width).toBeCloseTo(841.89, 2);
    expect(A4_LANDSCAPE.height).toBeCloseTo(595.28, 2);
  });
});

describe('getSlotRect', () => {
  it('returns left and right half-page rectangles', () => {
    expect(getSlotRect('left')).toEqual({
      x: 0,
      y: 0,
      width: A4_LANDSCAPE.width / 2,
      height: A4_LANDSCAPE.height,
    });
    expect(getSlotRect('right')).toEqual({
      x: A4_LANDSCAPE.width / 2,
      y: 0,
      width: A4_LANDSCAPE.width / 2,
      height: A4_LANDSCAPE.height,
    });
  });
});

describe('computePagePlacement', () => {
  it('fits a portrait source page without cropping', () => {
    const placement = computePagePlacement({
      sourceWidth: 300,
      sourceHeight: 600,
      side: 'left',
      scalingMode: 'fit',
    });

    expect(placement.clipRect).toEqual(getSlotRect('left'));
    expect(placement.drawRect.height).toBeCloseTo(A4_LANDSCAPE.height, 3);
    expect(placement.drawRect.width).toBeCloseTo(297.6378, 3);
    expect(placement.drawRect.x).toBeGreaterThan(0);
    expect(placement.drawRect.y).toBeCloseTo(0, 3);
  });

  it('fills the half page and allows clipping', () => {
    const placement = computePagePlacement({
      sourceWidth: 300,
      sourceHeight: 600,
      side: 'right',
      scalingMode: 'fill',
    });

    expect(placement.clipRect).toEqual(getSlotRect('right'));
    expect(placement.drawRect.width).toBeCloseTo(A4_LANDSCAPE.width / 2, 3);
    expect(placement.drawRect.height).toBeGreaterThan(A4_LANDSCAPE.height);
    expect(placement.drawRect.x).toBeCloseTo(A4_LANDSCAPE.width / 2, 3);
    expect(placement.drawRect.y).toBeLessThan(0);
  });
});
