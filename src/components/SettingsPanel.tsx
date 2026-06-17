import type { ChangeEvent } from 'react';
import { describePaddingMode, describeScalingMode } from '../lib/booklet/labels';
import type { BookletSettings, PaddingMode, ScalingMode } from '../types/booklet';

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
