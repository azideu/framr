import { WATERMARK_FONTS, WATERMARK_POSITIONS } from '../constants/framr';
import type { FrameSettings, WatermarkFont, WatermarkPosition } from '../types/framr';
import { SliderField } from './SliderField';

interface WatermarkCardProps {
  watermarkActive: boolean;
  watermarkText: string;
  watermarkFont: WatermarkFont;
  watermarkPosition: WatermarkPosition;
  watermarkSize: number;
  watermarkOpacity: number;
  onUpdate: (patch: Partial<FrameSettings>) => void;
}

export function WatermarkCard({
  watermarkActive,
  watermarkText,
  watermarkFont,
  watermarkPosition,
  watermarkSize,
  watermarkOpacity,
  onUpdate,
}: WatermarkCardProps) {
  return (
    <div className="control-card">
      <div className="card-header toggle-header">
        <h2>Signature Watermark</h2>
        <label className="switch-container">
          <input
            type="checkbox"
            role="switch"
            id="watermark-toggle"
            aria-label="Enable signature watermark"
            aria-checked={watermarkActive}
            checked={watermarkActive}
            onChange={(e) => onUpdate({ watermarkActive: e.target.checked })}
          />
          <span className="switch-slider"></span>
        </label>
      </div>

      <div
        className={`collapsible-panel ${watermarkActive ? 'expanded' : 'collapsed'}`}
        aria-hidden={!watermarkActive}
        inert={!watermarkActive}
      >
        <div className="input-group">
          <label htmlFor="watermark-text">Signature Text</label>
          <input
            type="text"
            id="watermark-text"
            value={watermarkText}
            placeholder="e.g. © Your Name"
            onChange={(e) => onUpdate({ watermarkText: e.target.value })}
          />
        </div>

        <div className="grid-2-col">
          <div className="input-group">
            <label htmlFor="watermark-font">Typography</label>
            <select
              id="watermark-font"
              value={watermarkFont}
              onChange={(e) => onUpdate({ watermarkFont: e.target.value as WatermarkFont })}
            >
              {WATERMARK_FONTS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div className="input-group">
            <label htmlFor="watermark-position">Placement</label>
            <select
              id="watermark-position"
              value={watermarkPosition}
              onChange={(e) =>
                onUpdate({ watermarkPosition: e.target.value as WatermarkPosition })
              }
            >
              {WATERMARK_POSITIONS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <SliderField
          id="watermark-size-slider"
          label="Signature Size"
          valueText={`${watermarkSize.toFixed(1)}%`}
          min={0.8}
          max={5.0}
          step={0.1}
          value={watermarkSize}
          onChange={(v) => onUpdate({ watermarkSize: v })}
        />

        <SliderField
          id="watermark-opacity-slider"
          label="Signature Opacity"
          valueText={`${watermarkOpacity}%`}
          min={10}
          max={100}
          step={5}
          value={watermarkOpacity}
          onChange={(v) => onUpdate({ watermarkOpacity: Math.round(v) })}
        />
      </div>
    </div>
  );
}
