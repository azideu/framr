import { useState } from 'react';
import { CAPTION_LAYOUTS, WATERMARK_FONTS, WATERMARK_POSITIONS } from '../constants/framr';
import {
  formatCameraName,
  formatExifDate,
  formatExposureString,
  hasCaptionOverride,
} from '../engine/exif';
import type {
  CaptionManualOverride,
  FrameSettings,
  PhotoCaptionSource,
  WatermarkFont,
  WatermarkPosition,
} from '../types/framr';
import { SliderField } from './SliderField';

interface CaptionCardProps {
  frameSettings: FrameSettings;
  captionSource: PhotoCaptionSource;
  onUpdate: (patch: Partial<FrameSettings>) => void;
  onUpdateCaptionOverride: (patch: Partial<CaptionManualOverride>) => void;
  onResetCaptionOverride: () => void;
}

export function CaptionCard({
  frameSettings,
  captionSource,
  onUpdate,
  onUpdateCaptionOverride,
  onResetCaptionOverride,
}: CaptionCardProps) {
  const [editingMeta, setEditingMeta] = useState(false);

  const active = frameSettings.watermarkActive;
  const layout = frameSettings.captionLayout;
  const usesExif = layout !== 'signature-only';
  const usesSignature = layout === 'signature-only' || layout === 'split-gallery';
  const usesPlacement = layout === 'signature-only' || layout === 'exif-only';

  const parsedCamera = formatCameraName(captionSource.exif?.make, captionSource.exif?.model);
  const parsedLens = captionSource.exif?.lensModel?.trim() ?? '';
  const parsedExposure = formatExposureString(captionSource.exif);
  const parsedDate = formatExifDate(captionSource.exif?.dateTaken);
  const hasEmbeddedExif = Boolean(parsedCamera || parsedLens || parsedExposure || parsedDate);
  const hasManualOverride = hasCaptionOverride(captionSource.captionOverride);

  const exifSummary = parsedCamera || parsedExposure || parsedLens || parsedDate;

  return (
    <div className="control-card">
      <div className="card-header toggle-header">
        <h2>Caption &amp; Signature</h2>
        <label className="switch-container">
          <input
            type="checkbox"
            role="switch"
            id="watermark-toggle"
            aria-label="Enable caption and signature"
            aria-checked={active}
            checked={active}
            onChange={(e) => onUpdate({ watermarkActive: e.target.checked })}
          />
          <span className="switch-slider"></span>
        </label>
      </div>

      <div
        className={`collapsible-panel ${active ? 'expanded' : 'collapsed'}`}
        aria-hidden={!active}
        inert={!active}
      >
        <div className="input-group">
          <span className="caption-group-label">Matte Layout</span>
          <div className="caption-layout-grid" role="group" aria-label="Caption layout">
            {CAPTION_LAYOUTS.map((opt) => {
              const isSelected = layout === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  className={`caption-layout-btn${isSelected ? ' active' : ''}`}
                  aria-pressed={isSelected}
                  onClick={() => onUpdate({ captionLayout: opt.value })}
                >
                  <span className="caption-layout-name">{opt.label}</span>
                  <span className="caption-layout-desc">{opt.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {usesExif && (
          <div className="caption-exif-section">
            <div className="caption-exif-status">
              <div className="caption-exif-badge-row">
                <span className={`caption-exif-pill${hasEmbeddedExif ? ' detected' : ''}`}>
                  <i
                    className={`fa-solid ${hasEmbeddedExif ? 'fa-camera' : 'fa-circle-info'}`}
                    aria-hidden="true"
                  ></i>{' '}
                  {hasEmbeddedExif ? 'EXIF detected' : 'No EXIF in this photo'}
                </span>
                {exifSummary && <span className="caption-exif-summary">{exifSummary}</span>}
              </div>

              <div className="caption-exif-actions">
                {hasManualOverride && (
                  <button
                    type="button"
                    className="text-btn"
                    onClick={onResetCaptionOverride}
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  className="text-btn"
                  aria-expanded={editingMeta}
                  onClick={() => setEditingMeta((prev) => !prev)}
                >
                  {editingMeta ? 'Done' : 'Edit metadata'}
                </button>
              </div>
            </div>

            <div className="caption-field-chips" role="group" aria-label="EXIF fields to display">
              <button
                type="button"
                className={`caption-chip-btn${frameSettings.exifShowCamera ? ' active' : ''}`}
                aria-pressed={frameSettings.exifShowCamera}
                onClick={() => onUpdate({ exifShowCamera: !frameSettings.exifShowCamera })}
              >
                Camera
              </button>
              <button
                type="button"
                className={`caption-chip-btn${frameSettings.exifShowLens ? ' active' : ''}`}
                aria-pressed={frameSettings.exifShowLens}
                onClick={() => onUpdate({ exifShowLens: !frameSettings.exifShowLens })}
              >
                Lens
              </button>
              <button
                type="button"
                className={`caption-chip-btn${frameSettings.exifShowExposure ? ' active' : ''}`}
                aria-pressed={frameSettings.exifShowExposure}
                onClick={() => onUpdate({ exifShowExposure: !frameSettings.exifShowExposure })}
              >
                Exposure
              </button>
              <button
                type="button"
                className={`caption-chip-btn${frameSettings.exifShowDate ? ' active' : ''}`}
                aria-pressed={frameSettings.exifShowDate}
                onClick={() => onUpdate({ exifShowDate: !frameSettings.exifShowDate })}
              >
                Date
              </button>
            </div>

            {editingMeta && (
              <div className="caption-override-fields">
                <div className="input-group">
                  <label htmlFor="exif-override-camera">Camera Override</label>
                  <input
                    type="text"
                    id="exif-override-camera"
                    value={captionSource.captionOverride?.camera ?? ''}
                    placeholder={parsedCamera || 'e.g. Fujifilm X-T5'}
                    onChange={(e) => onUpdateCaptionOverride({ camera: e.target.value })}
                  />
                </div>
                <div className="input-group">
                  <label htmlFor="exif-override-lens">Lens Override</label>
                  <input
                    type="text"
                    id="exif-override-lens"
                    value={captionSource.captionOverride?.lens ?? ''}
                    placeholder={parsedLens || 'e.g. XF 23mm f/1.4'}
                    onChange={(e) => onUpdateCaptionOverride({ lens: e.target.value })}
                  />
                </div>
                <div className="grid-2-col">
                  <div className="input-group">
                    <label htmlFor="exif-override-exposure">Exposure</label>
                    <input
                      type="text"
                      id="exif-override-exposure"
                      value={captionSource.captionOverride?.exposure ?? ''}
                      placeholder={parsedExposure || '23mm · f/1.4 · 1/500s · ISO 160'}
                      onChange={(e) => onUpdateCaptionOverride({ exposure: e.target.value })}
                    />
                  </div>
                  <div className="input-group">
                    <label htmlFor="exif-override-date">Date</label>
                    <input
                      type="text"
                      id="exif-override-date"
                      value={captionSource.captionOverride?.date ?? ''}
                      placeholder={parsedDate || '2026.12.09'}
                      onChange={(e) => onUpdateCaptionOverride({ date: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {usesSignature && (
          <div className="input-group">
            <label htmlFor="watermark-text">Signature Text</label>
            <input
              type="text"
              id="watermark-text"
              value={frameSettings.watermarkText}
              placeholder="e.g. © Your Name"
              onChange={(e) => onUpdate({ watermarkText: e.target.value })}
            />
          </div>
        )}

        {(usesSignature || usesPlacement) && (
          <div className={usesSignature && usesPlacement ? 'grid-2-col' : 'input-group'}>
            {usesSignature && (
              <div className="input-group">
                <label htmlFor="watermark-font">Signature Font</label>
                <select
                  id="watermark-font"
                  value={frameSettings.watermarkFont}
                  onChange={(e) => onUpdate({ watermarkFont: e.target.value as WatermarkFont })}
                >
                  {WATERMARK_FONTS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {usesPlacement && (
              <div className="input-group">
                <label htmlFor="watermark-position">Placement</label>
                <select
                  id="watermark-position"
                  value={frameSettings.watermarkPosition}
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
            )}
          </div>
        )}

        <SliderField
          id="watermark-size-slider"
          label="Caption Size"
          valueText={`${frameSettings.watermarkSize.toFixed(1)}%`}
          min={0.8}
          max={5.0}
          step={0.1}
          value={frameSettings.watermarkSize}
          onChange={(v) => onUpdate({ watermarkSize: v })}
        />

        <SliderField
          id="watermark-opacity-slider"
          label="Caption Opacity"
          valueText={`${frameSettings.watermarkOpacity}%`}
          min={10}
          max={100}
          step={5}
          value={frameSettings.watermarkOpacity}
          onChange={(v) => onUpdate({ watermarkOpacity: Math.round(v) })}
        />

        {frameSettings.borderSize < 12 && (
          <p className="caption-clearance-tip">
            Increase Border Thickness for extra bottom matte clearance.
          </p>
        )}
      </div>
    </div>
  );
}
