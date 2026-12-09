import { PRESETS, PRESET_BASE_RESET } from '../constants/framr';
import type { AppMode, FrameSettings, PresetId } from '../types/framr';

interface PresetsCardProps {
  mode: AppMode;
  frameSettings: FrameSettings;
  onApplyPreset: (presetId: PresetId) => void;
}

function isPresetActive(
  mode: AppMode,
  settings: FrameSettings,
  overrides: Partial<FrameSettings>,
): boolean {
  const merged = { ...PRESET_BASE_RESET, ...overrides };
  return (Object.keys(merged) as (keyof FrameSettings)[]).every((key) => {
    if (mode === 'carousel' && key === 'canvasRatio') return true;
    return settings[key] === merged[key];
  });
}

export function PresetsCard({ mode, frameSettings, onApplyPreset }: PresetsCardProps) {
  return (
    <div className="control-card">
      <div className="card-header">
        <h2>Quick Presets</h2>
      </div>
      <div className="presets-grid">
        {PRESETS.map((preset) => {
          const active = isPresetActive(mode, frameSettings, preset.overrides);
          return (
            <button
              key={preset.id}
              type="button"
              className={`preset-btn${active ? ' active' : ''}`}
              aria-pressed={active}
              onClick={() => onApplyPreset(preset.id)}
            >
              <span className={`preset-swatch ${preset.swatchClass}`}></span> {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
