import type { FrameSettings } from '../types/framr';
import { SliderField } from './SliderField';

interface CornersShadowsCardProps {
  frameRounding: number;
  imageRounding: number;
  shadowBlur: number;
  shadowOpacity: number;
  onUpdate: (patch: Partial<FrameSettings>) => void;
}

export function CornersShadowsCard({
  frameRounding,
  imageRounding,
  shadowBlur,
  shadowOpacity,
  onUpdate,
}: CornersShadowsCardProps) {
  return (
    <div className="control-card">
      <div className="card-header">
        <h2>Corners &amp; Shadows</h2>
      </div>

      <SliderField
        id="frame-rounding-slider"
        label="Frame Rounding"
        valueText={`${frameRounding}px`}
        min={0}
        max={40}
        step={1}
        value={frameRounding}
        onChange={(v) => onUpdate({ frameRounding: Math.round(v) })}
      />

      <SliderField
        id="image-rounding-slider"
        label="Inner Image Rounding"
        valueText={`${imageRounding}px`}
        min={0}
        max={40}
        step={1}
        value={imageRounding}
        onChange={(v) => onUpdate({ imageRounding: Math.round(v) })}
      />

      <SliderField
        id="shadow-blur-slider"
        label="Print Matte Drop Shadow"
        valueText={`${shadowBlur}px`}
        min={0}
        max={50}
        step={1}
        value={shadowBlur}
        onChange={(v) => onUpdate({ shadowBlur: Math.round(v) })}
      />

      {shadowBlur > 0 && (
        <SliderField
          id="shadow-opacity-slider"
          label="Shadow Intensity"
          valueText={`${shadowOpacity}%`}
          min={0}
          max={100}
          step={1}
          value={shadowOpacity}
          onChange={(v) => onUpdate({ shadowOpacity: Math.round(v) })}
        />
      )}
    </div>
  );
}
