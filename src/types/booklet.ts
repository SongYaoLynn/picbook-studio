export type PaddingMode = 'auto' | 'strict';
export type ScalingMode = 'fit' | 'fill';
export type PageSourceMode = 'pdf-pages' | 'split-wide-pages';

export interface BookletSettings {
  paper: 'a4';
  orientation: 'landscape';
  paddingMode: PaddingMode;
  scalingMode: ScalingMode;
  pageSourceMode: PageSourceMode;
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
  pageSourceMode: 'pdf-pages',
  rotateEvenPages: true,
};
