import type { ChangeEvent } from 'react';
import { describePaddingMode, describePageSourceMode, describeScalingMode } from '../lib/booklet/labels';
import type { BookletSettings, PaddingMode, PageSourceMode, ScalingMode } from '../types/booklet';

interface SettingsPanelProps {
  settings: BookletSettings;
  disabled?: boolean;
  onSettingsChange: (settings: BookletSettings) => void;
}

export function SettingsPanel({ settings, disabled = false, onSettingsChange }: SettingsPanelProps) {
  function updateSettings(patch: Partial<BookletSettings>) {
    onSettingsChange({ ...settings, ...patch });
  }

  function handlePaddingModeChange(event: ChangeEvent<HTMLSelectElement>) {
    updateSettings({ paddingMode: event.target.value as PaddingMode });
  }

  function handleScalingModeChange(event: ChangeEvent<HTMLSelectElement>) {
    updateSettings({ scalingMode: event.target.value as ScalingMode });
  }

  function handlePageSourceModeChange(event: ChangeEvent<HTMLSelectElement>) {
    updateSettings({ pageSourceMode: event.target.value as PageSourceMode });
  }

  function handleRotateEvenPagesChange(event: ChangeEvent<HTMLInputElement>) {
    updateSettings({ rotateEvenPages: event.target.checked });
  }

  return (
    <section className="settings-panel" aria-label="全局设置">
      <div className="field-group">
        <label htmlFor="padding-mode">补白模式</label>
        <select id="padding-mode" value={settings.paddingMode} onChange={handlePaddingModeChange} disabled={disabled}>
          <option value="auto">{describePaddingMode('auto')}</option>
          <option value="strict">{describePaddingMode('strict')}</option>
        </select>
      </div>

      <div className="field-group">
        <label htmlFor="scaling-mode">缩放模式</label>
        <select id="scaling-mode" value={settings.scalingMode} onChange={handleScalingModeChange} disabled={disabled}>
          <option value="fit">{describeScalingMode('fit')}</option>
          <option value="fill">{describeScalingMode('fill')}</option>
        </select>
      </div>

      <div className="field-group">
        <label htmlFor="page-source-mode">页面来源</label>
        <select
          id="page-source-mode"
          value={settings.pageSourceMode}
          onChange={handlePageSourceModeChange}
          disabled={disabled}
        >
          <option value="pdf-pages">{describePageSourceMode('pdf-pages')}</option>
          <option value="split-wide-pages">{describePageSourceMode('split-wide-pages')}</option>
        </select>
      </div>

      <label className="checkbox-field" htmlFor="rotate-even-pages">
        <input
          id="rotate-even-pages"
          type="checkbox"
          checked={settings.rotateEvenPages}
          onChange={handleRotateEvenPagesChange}
          disabled={disabled}
        />
        <span>偶数输出页旋转 180 度</span>
      </label>
    </section>
  );
}
