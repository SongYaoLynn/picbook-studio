export type PaddingMode = 'auto' | 'strict';
export type ScalingMode = 'fit' | 'fill';

export interface BookletSettings {
  paper: 'a4';
  orientation: 'landscape';
  paddingMode: PaddingMode;
  scalingMode: ScalingMode;
  rotateEvenPages: boolean;
}

export interface PageSlot {
  sourcePageNumber: number | null;
  side: 'left' | 'right';
}

export interface BookletSpread {
  outputPageNumber: number;
  left: PageSlot;
  right: PageSlot;
  rotate: boolean;
}

export interface BookletPlan {
  originalPageCount: number;
  paddingPageCount: number;
  paddedPageCount: number;
  outputPageCount: number;
  spreads: BookletSpread[];
}

export const defaultBookletSettings: BookletSettings = {
  paper: 'a4',
  orientation: 'landscape',
  paddingMode: 'auto',
  scalingMode: 'fit',
  rotateEvenPages: true,
};
