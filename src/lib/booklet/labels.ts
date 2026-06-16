import type { BookletSettings, PaddingMode, ScalingMode } from '../../types/booklet';

export function describePaddingMode(paddingMode: PaddingMode): string {
  return paddingMode === 'auto' ? '自动补白到 4 的倍数' : '严格模式，页数不足 4 的倍数时阻止导出';
}

export function describeScalingMode(scalingMode: ScalingMode): string {
  return scalingMode === 'fit' ? '适配完整页面，不裁切' : '填满半页区域，允许裁切边缘';
}

export function describeRotationSetting(settings: Pick<BookletSettings, 'rotateEvenPages'>): string {
  return settings.rotateEvenPages ? '已开启' : '未开启';
}
