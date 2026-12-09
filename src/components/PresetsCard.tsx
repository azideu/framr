import { PRESETS } from '../constants/framr';
import type { PresetId } from '../types/framr';

interface PresetsCardProps {
  onApplyPreset: (presetId: PresetId) => void;
}

export function PresetsCard({ onApplyPreset }: PresetsCardProps) {
  return (
    <div className="control-card">
      <div className="card-header">
        <span className="step-num">2</span>
        <h2>Quick Presets</h2>
      </div>
      <div className="presets-grid">
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="preset-btn"
            onClick={() => onApplyPreset(preset.id)}
          >
            <span className={`preset-swatch ${preset.swatchClass}`}></span> {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
}
