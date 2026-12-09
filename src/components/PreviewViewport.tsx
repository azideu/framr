import type { CSSProperties, RefObject } from 'react';
import { hexToRgb, isColorDark } from '../engine/color';
import { calculateExportDimensions, computePreviewPaddingPercent } from '../engine/layout';
import type { SelectModifiers } from '../hooks/useFramrApp';
import type {
  AppMode,
  BatchItem,
  BatchUndoState,
  FrameSettings,
  LoadedImageState,
} from '../types/framr';
import { BatchFilmstrip } from './BatchFilmstrip';

interface PreviewViewportProps {
  mode: AppMode;
  frameSettings: FrameSettings;
  loadedImage: LoadedImageState;
  batchItems: BatchItem[];
  activeBatchIndex: number;
  selectedIds: Set<number>;
  failedCount: number;
  undoBanner: BatchUndoState;
  isExporting: boolean;
  previewOuterRef: RefObject<HTMLDivElement | null>;
  onReset: () => void;
  onSelectBatchItem: (index: number, modifiers?: SelectModifiers) => void;
  onRemoveBatchItem: (index: number) => void;
  onRemoveSelected: () => void;
  onClearSelection: () => void;
  onReorderBatchItems: (fromIndex: number, toIndex: number) => void;
  onAddFiles: (files: FileList | File[]) => void;
  onClearBatch: () => void;
  onLoadSampleBatch: () => void;
  onRetryFailed: () => void;
  onUndo: () => void;
  onDismissUndo: () => void;
}

export function PreviewViewport({
  mode,
  frameSettings,
  loadedImage,
  batchItems,
  activeBatchIndex,
  selectedIds,
  failedCount,
  undoBanner,
  isExporting,
  previewOuterRef,
  onReset,
  onSelectBatchItem,
  onRemoveBatchItem,
  onRemoveSelected,
  onClearSelection,
  onReorderBatchItems,
  onAddFiles,
  onClearBatch,
  onLoadSampleBatch,
  onRetryFailed,
  onUndo,
  onDismissUndo,
}: PreviewViewportProps) {
  const isBatch = mode === 'batch';
  const hasImage = loadedImage.width > 0 && loadedImage.height > 0;

  let aspectRatioStyle = '1 / 1';
  if (frameSettings.canvasRatio === '4:5') {
    aspectRatioStyle = '4 / 5';
  } else if (frameSettings.canvasRatio === '9:16') {
    aspectRatioStyle = '9 / 16';
  } else if (frameSettings.canvasRatio === 'original' && hasImage) {
    aspectRatioStyle = `${loadedImage.width} / ${loadedImage.height}`;
  }

  const paddingPercent = hasImage
    ? computePreviewPaddingPercent(
        loadedImage.width,
        loadedImage.height,
        frameSettings.canvasRatio,
        frameSettings.borderSize,
      )
    : 5;

  const borderRgb = hexToRgb(frameSettings.borderColor);
  const darkBorder = isColorDark(borderRgb);

  let imageBoxShadow = 'none';
  if (frameSettings.shadowBlur > 0) {
    const shadowColorStr = darkBorder
      ? `rgba(255, 255, 255, ${frameSettings.shadowOpacity / 200})`
      : `rgba(0, 0, 0, ${frameSettings.shadowOpacity / 100})`;
    const offset = frameSettings.shadowBlur * 0.3;
    imageBoxShadow = `0px ${offset}px ${frameSettings.shadowBlur}px ${shadowColorStr}`;
  }

  const watermarkStyle: CSSProperties = {};
  if (frameSettings.watermarkActive) {
    if (frameSettings.watermarkFont === 'EB Garamond') {
      watermarkStyle.fontFamily = "'EB Garamond', serif";
      watermarkStyle.fontStyle = 'italic';
    } else if (frameSettings.watermarkFont === 'Alex Brush') {
      watermarkStyle.fontFamily = "'Alex Brush', cursive";
      watermarkStyle.fontStyle = 'normal';
    } else {
      watermarkStyle.fontFamily = "'Inter', sans-serif";
      watermarkStyle.fontStyle = 'normal';
    }
    watermarkStyle.fontSize = `${frameSettings.watermarkSize * 6}px`;
    watermarkStyle.color = darkBorder ? '#FFFFFF' : '#000000';
    watermarkStyle.opacity = frameSettings.watermarkOpacity / 100;
  }

  const dims = hasImage
    ? calculateExportDimensions(
        loadedImage.width,
        loadedImage.height,
        frameSettings.canvasRatio,
        frameSettings.borderSize,
      )
    : null;

  const resBadgeText = dims
    ? `Target Export: ${dims.w} × ${dims.h} px (${((dims.w * dims.h) / 1000000).toFixed(1)} MP)`
    : 'Calculating resolution...';

  const currentBatchItem =
    activeBatchIndex >= 0 && activeBatchIndex < batchItems.length
      ? batchItems[activeBatchIndex]
      : null;
  const batchMetaText = currentBatchItem
    ? `Batch ${activeBatchIndex + 1} / ${batchItems.length} · ${currentBatchItem.name}`
    : `Batch Empty · Previewing ${loadedImage.name}`;

  return (
    <section className="preview-viewport">
      <div className="preview-header">
        <div className="viewport-title-row">
          <h3>Live Fine-Art Canvas Preview</h3>
          <div className="viewport-badges-row">
            <span className="res-badge" id="export-res-badge">
              {resBadgeText}
            </span>
            {isBatch && (
              <span className="res-badge batch-meta-badge" id="batch-preview-meta">
                {batchMetaText}
              </span>
            )}
          </div>
        </div>
        <div className="viewport-controls">
          <button type="button" id="reset-btn" className="text-btn" onClick={onReset}>
            <i className="fa-solid fa-arrow-rotate-left" aria-hidden="true"></i> Reset Settings
          </button>
        </div>
      </div>

      <div className="canvas-viewport-wrapper">
        <div
          ref={previewOuterRef}
          className="aspect-ratio-box-outer"
          id="preview-outer-frame"
          style={{
            aspectRatio: aspectRatioStyle,
            backgroundColor: frameSettings.borderColor,
            borderRadius: `${frameSettings.frameRounding}px`,
          }}
        >
          <div
            className="aspect-ratio-box-inner"
            id="preview-inner-canvas"
            style={{ padding: `${paddingPercent}%` }}
          >
            <div
              className="preview-image-container"
              id="preview-image-container"
              style={{
                borderRadius: `${frameSettings.imageRounding}px`,
                boxShadow: imageBoxShadow,
              }}
            >
              <img
                id="preview-img"
                src={loadedImage.src}
                alt="Preview Photo"
                style={{
                  transform: `scale(${frameSettings.imageScale / 100}) translateY(${
                    frameSettings.verticalOffset
                  }%)`,
                }}
              />
            </div>

            {frameSettings.watermarkActive && (
              <div
                id="preview-watermark"
                className={`preview-watermark-overlay pos-${frameSettings.watermarkPosition}`}
                style={watermarkStyle}
              >
                {frameSettings.watermarkText}
              </div>
            )}
          </div>
        </div>
      </div>

      {isBatch && (
        <BatchFilmstrip
          items={batchItems}
          activeIndex={activeBatchIndex}
          selectedIds={selectedIds}
          failedCount={failedCount}
          isExporting={isExporting}
          undoBanner={undoBanner}
          onSelect={onSelectBatchItem}
          onRemove={onRemoveBatchItem}
          onRemoveSelected={onRemoveSelected}
          onClearSelection={onClearSelection}
          onReorder={onReorderBatchItems}
          onAddFiles={onAddFiles}
          onClearBatch={onClearBatch}
          onLoadSampleBatch={onLoadSampleBatch}
          onRetryFailed={onRetryFailed}
          onUndo={onUndo}
          onDismissUndo={onDismissUndo}
        />
      )}

      <footer className="viewport-footer">
        <p>
          <i className="fa-solid fa-circle-info" aria-hidden="true"></i> Adjust controls on the
          left. The high-res exporter renders pixel-perfect frames using the original photo&apos;s
          full resolution without loss of detail.
        </p>
      </footer>
    </section>
  );
}
