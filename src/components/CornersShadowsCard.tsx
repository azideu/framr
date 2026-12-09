import { useEffect, useState } from 'react';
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
  const hasActiveValues = frameRounding > 0 || imageRounding > 0 || shadowBlur > 0;
  const [isOpen, setIsOpen] = useState(hasActiveValues);

  useEffect(() => {
    if (hasActiveValues) {
      setIsOpen(true);
    }
  }, [hasActiveValues]);

  return (
    <div className="control-card">
      <button
        type="button"
        className="card-collapse-trigger"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <span className="card-collapse-title">Corners &amp; Shadows</span>
        <span className="card-collapse-meta">
          {hasActiveValues && !isOpen ? 'Active · ' : ''}
          <i
            className={`fa-solid ${isOpen ? 'fa-chevron-up' : 'fa-chevron-down'}`}
            aria-hidden="true"
          ></i>
        </span>
      </button>

      <div
        className={`collapsible-panel ${isOpen ? 'expanded' : 'collapsed'}`}
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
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
    </div>
  );
}
