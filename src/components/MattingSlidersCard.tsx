import type { FrameSettings } from '../types/framr';
import { SliderField } from './SliderField';

interface MattingSlidersCardProps {
  borderSize: number;
  imageScale: number;
  verticalOffset: number;
  onUpdate: (patch: Partial<FrameSettings>) => void;
}

export function MattingSlidersCard({
  borderSize,
  imageScale,
  verticalOffset,
  onUpdate,
}: MattingSlidersCardProps) {
  return (
    <div className="control-card">
      <div className="card-header">
        <h2>Matting &amp; Framing Sliders</h2>
      </div>

      <SliderField
        id="border-size-slider"
        label="Border Thickness"
        valueText={String(borderSize)}
        min={0}
        max={100}
        step={1}
        value={borderSize}
        onChange={(v) => onUpdate({ borderSize: Math.round(v) })}
      />

      <SliderField
        id="image-scale-slider"
        label="Image Scale / Zoom"
        valueText={`${imageScale}%`}
        min={50}
        max={150}
        step={1}
        value={imageScale}
        onChange={(v) => onUpdate({ imageScale: Math.round(v) })}
      />

      <SliderField
        id="vertical-offset-slider"
        label="Vertical Offset (Matte Style)"
        valueText={`${verticalOffset}%`}
        min={-20}
        max={20}
        step={0.5}
        value={verticalOffset}
        onChange={(v) => onUpdate({ verticalOffset: v })}
      />
    </div>
  );
}
