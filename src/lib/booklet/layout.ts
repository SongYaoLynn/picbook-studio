import type { PageSlot, ScalingMode } from '../../types/booklet';

export const A4_LANDSCAPE = {
  width: 841.8897637795,
  height: 595.2755905512,
} as const;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PagePlacementInput {
  sourceWidth: number;
  sourceHeight: number;
  side: PageSlot['side'];
  scalingMode: ScalingMode;
}

export interface PagePlacement {
  clipRect: Rect;
  drawRect: Rect;
}

export function getSlotRect(side: PageSlot['side']): Rect {
  const width = A4_LANDSCAPE.width / 2;

  return {
    x: side === 'left' ? 0 : width,
    y: 0,
    width,
    height: A4_LANDSCAPE.height,
  };
}

export function computePagePlacement(input: PagePlacementInput): PagePlacement {
  const slot = getSlotRect(input.side);
  const scale =
    input.scalingMode === 'fit'
      ? Math.min(slot.width / input.sourceWidth, slot.height / input.sourceHeight)
      : Math.max(slot.width / input.sourceWidth, slot.height / input.sourceHeight);

  const width = input.sourceWidth * scale;
  const height = input.sourceHeight * scale;

  return {
    clipRect: slot,
    drawRect: {
      x: slot.x + (slot.width - width) / 2,
      y: slot.y + (slot.height - height) / 2,
      width,
      height,
    },
  };
}
