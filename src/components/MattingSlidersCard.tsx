import type { BatchItemOverrides, FrameSettings, MattingEditScope } from '../types/framr';
import { SliderField } from './SliderField';

interface MattingSlidersCardProps {
  borderSize: number;
  imageScale: number;
  verticalOffset: number;
  isBatchMode: boolean;
  hasActiveBatchItem: boolean;
  mattingScope: MattingEditScope;
  hasPhotoOverrides: boolean;
  imageScaleOverridden: boolean;
  verticalOffsetOverridden: boolean;
  onScopeChange: (scope: MattingEditScope) => void;
  onUpdate: (patch: Partial<FrameSettings>) => void;
  onUpdatePhotoOverride: (patch: Partial<BatchItemOverrides>) => void;
  onResetPhotoOverrides: () => void;
}

export function MattingSlidersCard({
  borderSize,
  imageScale,
  verticalOffset,
  isBatchMode,
  hasActiveBatchItem,
  mattingScope,
  hasPhotoOverrides,
  imageScaleOverridden,
  verticalOffsetOverridden,
  onScopeChange,
  onUpdate,
  onUpdatePhotoOverride,
  onResetPhotoOverrides,
}: MattingSlidersCardProps) {
  const showScopeSwitcher = isBatchMode && hasActiveBatchItem;
  const editingThisPhoto = showScopeSwitcher && mattingScope === 'photo';

  return (
    <div className="control-card">
      <div className={`card-header${showScopeSwitcher ? ' card-header-split' : ''}`}>
        <h2>Matting &amp; Framing Sliders</h2>
        {showScopeSwitcher && (
          <div className="mode-switcher" role="group" aria-label="Matting edit scope">
            <button
              type="button"
              className={`mode-btn${mattingScope === 'all' ? ' active' : ''}`}
              aria-pressed={mattingScope === 'all'}
              onClick={() => onScopeChange('all')}
            >
              All
            </button>
            <button
              type="button"
              className={`mode-btn${mattingScope === 'photo' ? ' active' : ''}`}
              aria-pressed={mattingScope === 'photo'}
              onClick={() => onScopeChange('photo')}
            >
              This Photo
            </button>
          </div>
        )}
      </div>

      {showScopeSwitcher && mattingScope === 'all' && hasPhotoOverrides && (
        <div className="matting-override-note">
          <span>This photo has custom zoom/offset</span>
          <button
            type="button"
            className="text-btn"
            onClick={onResetPhotoOverrides}
          >
            Reset
          </button>
        </div>
      )}

      <SliderField
        id="border-size-slider"
        label={editingThisPhoto ? 'Border Thickness (Shared)' : 'Border Thickness'}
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
        valueText={imageScaleOverridden && editingThisPhoto ? `${imageScale}% · Custom` : `${imageScale}%`}
        min={50}
        max={150}
        step={1}
        value={imageScale}
        onChange={(v) => {
          const next = Math.round(v);
          if (editingThisPhoto) {
            onUpdatePhotoOverride({ imageScale: next });
          } else {
            onUpdate({ imageScale: next });
          }
        }}
      />

      <SliderField
        id="vertical-offset-slider"
        label="Vertical Offset (Matte Style)"
        valueText={
          verticalOffsetOverridden && editingThisPhoto
            ? `${verticalOffset}% · Custom`
            : `${verticalOffset}%`
        }
        min={-20}
        max={20}
        step={0.5}
        value={verticalOffset}
        onChange={(v) => {
          if (editingThisPhoto) {
            onUpdatePhotoOverride({ verticalOffset: v });
          } else {
            onUpdate({ verticalOffset: v });
          }
        }}
      />

      {editingThisPhoto && hasPhotoOverrides && (
        <div className="matting-reset-row">
          <button type="button" className="text-btn" onClick={onResetPhotoOverrides}>
            <i className="fa-solid fa-arrow-rotate-left" aria-hidden="true"></i> Reset photo to
            shared
          </button>
        </div>
      )}
    </div>
  );
}
