import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { hexToRgb, isColorDark } from '../engine/color';
import { resolveCaptionContent } from '../engine/exif';
import {
  calculateCarouselExportDimensions,
  calculateExportDimensions,
  computeCaptionLayout,
  computeCarouselGeometry,
  computeFrameGeometry,
  getCarouselSlideRatioValue,
} from '../engine/layout';
import type { SelectModifiers } from '../hooks/useFramrApp';
import type {
  AppMode,
  AppToast,
  BatchItem,
  BatchUndoState,
  CarouselSettings,
  FrameSettings,
  LoadedImageState,
  PhotoCaptionSource,
} from '../types/framr';
import { BatchFilmstrip } from './BatchFilmstrip';

interface PreviewViewportProps {
  mode: AppMode;
  frameSettings: FrameSettings;
  carouselSettings: CarouselSettings;
  captionSource: PhotoCaptionSource;
  loadedImage: LoadedImageState;
  batchItems: BatchItem[];
  activeBatchIndex: number;
  selectedIds: Set<number>;
  failedCount: number;
  undoBanner: BatchUndoState;
  toast: AppToast;
  isExporting: boolean;
  onReset: () => void;
  onToggleCarouselGuides: () => void;
  onUndoReset: () => void;
  onDismissToast: () => void;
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
  carouselSettings,
  captionSource,
  loadedImage,
  batchItems,
  activeBatchIndex,
  selectedIds,
  failedCount,
  undoBanner,
  toast,
  isExporting,
  onReset,
  onToggleCarouselGuides,
  onUndoReset,
  onDismissToast,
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
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [wrapperSize, setWrapperSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const updateSize = (w: number, h: number) => {
      const nextW = Math.max(Math.floor(w), 0);
      const nextH = Math.max(Math.floor(h), 0);
      setWrapperSize((prev) => (prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }));
    };

    const style = window.getComputedStyle(el);
    const padX = parseFloat(style.paddingLeft || '0') + parseFloat(style.paddingRight || '0');
    const padY = parseFloat(style.paddingTop || '0') + parseFloat(style.paddingBottom || '0');
    updateSize(el.clientWidth - padX, el.clientHeight - padY);

    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateSize(entry.contentRect.width, entry.contentRect.height);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isBatch = mode === 'batch';
  const isCarousel = mode === 'carousel';
  const hasImage = loadedImage.width > 0 && loadedImage.height > 0;

  let targetAspect = 1;
  if (isCarousel) {
    targetAspect = carouselSettings.slideCount * getCarouselSlideRatioValue(carouselSettings.slideRatio);
  } else if (frameSettings.canvasRatio === '4:5') {
    targetAspect = 4 / 5;
  } else if (frameSettings.canvasRatio === '9:16') {
    targetAspect = 9 / 16;
  } else if (frameSettings.canvasRatio === 'original' && hasImage) {
    targetAspect = loadedImage.width / loadedImage.height;
  }

  let frameW = 0;
  let frameH = 0;
  if (wrapperSize.w > 0 && wrapperSize.h > 0) {
    frameW = wrapperSize.w;
    frameH = frameW / targetAspect;
    if (frameH > wrapperSize.h) {
      frameH = wrapperSize.h;
      frameW = frameH * targetAspect;
    }
    if (isCarousel && Math.floor(frameW) >= carouselSettings.slideCount) {
      const units = Math.floor(frameW / carouselSettings.slideCount);
      frameW = units * carouselSettings.slideCount;
      frameH = Math.max(Math.round(frameW / targetAspect), 1);
    } else {
      frameW = Math.max(Math.floor(frameW), 1);
      frameH = Math.max(Math.floor(frameH), 1);
    }
  }

  const geometry =
    hasImage && frameW > 0 && frameH > 0
      ? isCarousel
        ? computeCarouselGeometry(
            loadedImage.width,
            loadedImage.height,
            frameW,
            frameH,
            carouselSettings.slideCount,
            frameSettings,
          )
        : computeFrameGeometry(loadedImage.width, loadedImage.height, frameW, frameH, frameSettings)
      : null;

  const borderRgb = hexToRgb(frameSettings.borderColor);
  const darkBorder = isColorDark(borderRgb);

  let imageBoxShadow = 'none';
  if (frameSettings.shadowBlur > 0 && geometry) {
    const shadowColorStr = darkBorder
      ? `rgba(255, 255, 255, ${frameSettings.shadowOpacity / 200})`
      : `rgba(0, 0, 0, ${frameSettings.shadowOpacity / 100})`;
    imageBoxShadow = `0px ${geometry.shadowOffsetYPx}px ${geometry.shadowBlurPx}px ${shadowColorStr}`;
  }

  const resolvedCaption = resolveCaptionContent(
    frameSettings,
    captionSource.exif,
    captionSource.captionOverride,
  );

  const captionPlan =
    !isCarousel && geometry && frameW > 0 && frameH > 0
      ? computeCaptionLayout(geometry, frameW, frameH, frameSettings, resolvedCaption)
      : null;

  const captionColor = darkBorder ? '#FFFFFF' : '#000000';
  const baseCaptionOpacity = frameSettings.watermarkOpacity / 100;

  const singleDims =
    !isCarousel && hasImage
      ? calculateExportDimensions(
          loadedImage.width,
          loadedImage.height,
          frameSettings.canvasRatio,
          frameSettings.borderSize,
        )
      : null;

  const carouselDims =
    isCarousel && hasImage
      ? calculateCarouselExportDimensions(
          loadedImage.width,
          loadedImage.height,
          carouselSettings.slideRatio,
          carouselSettings.slideCount,
          frameSettings.borderSize,
        )
      : null;

  const resBadgeText = isCarousel
    ? carouselDims
      ? `${carouselDims.slideCount} × ${carouselDims.slideW} × ${carouselDims.slideH} px (${carouselSettings.slideRatio} · Total ${carouselDims.totalW} × ${carouselDims.totalH})`
      : 'Loading photo…'
    : singleDims
      ? `Target Export: ${singleDims.w} × ${singleDims.h} px (${((singleDims.w * singleDims.h) / 1000000).toFixed(1)} MP)`
      : 'Loading photo…';

  const currentBatchItem =
    activeBatchIndex >= 0 && activeBatchIndex < batchItems.length
      ? batchItems[activeBatchIndex]
      : null;
  const batchMetaText = currentBatchItem
    ? `Batch ${activeBatchIndex + 1} / ${batchItems.length} · ${currentBatchItem.name}`
    : `Batch Empty · Previewing ${loadedImage.name}`;

  return (
    <section className="preview-viewport" aria-label="Live canvas preview">
      <div className="preview-header">
        <div className="viewport-title-row">
          <h2>{isCarousel ? 'Live Carousel Strip Preview' : 'Live Fine-Art Canvas Preview'}</h2>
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
          {isCarousel && (
            <button
              type="button"
              id="toggle-guides-btn"
              className={`guide-toggle-btn${carouselSettings.showGuides ? ' active' : ''}`}
              aria-pressed={carouselSettings.showGuides}
              onClick={onToggleCarouselGuides}
            >
              <i className="fa-solid fa-grip-lines-vertical" aria-hidden="true"></i> Guides
            </button>
          )}
          <button type="button" id="reset-btn" className="text-btn" onClick={onReset}>
            <i className="fa-solid fa-arrow-rotate-left" aria-hidden="true"></i> Reset Settings
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`app-toast-banner ${toast.kind}`}
          role={toast.kind === 'error' ? 'alert' : 'status'}
          aria-live={toast.kind === 'error' ? 'assertive' : 'polite'}
        >
          <span className="app-toast-message">{toast.message}</span>
          <div className="app-toast-actions">
            {toast.canUndoReset && (
              <button type="button" className="app-toast-undo" onClick={onUndoReset}>
                Undo
              </button>
            )}
            <button
              type="button"
              className="app-toast-dismiss"
              aria-label="Dismiss notification"
              onClick={onDismissToast}
            >
              <i className="fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
          </div>
        </div>
      )}

      <div ref={wrapperRef} className="canvas-viewport-wrapper">
        <div
          className="aspect-ratio-box-outer"
          id="preview-outer-frame"
          style={
            frameW > 0 && frameH > 0
              ? {
                  width: `${frameW}px`,
                  height: `${frameH}px`,
                  backgroundColor: frameSettings.borderColor,
                  borderRadius: geometry
                    ? `${geometry.frameRadiusPx}px`
                    : `${frameSettings.frameRounding}px`,
                }
              : {
                  aspectRatio: `${targetAspect}`,
                  backgroundColor: frameSettings.borderColor,
                }
          }
        >
          {geometry ? (
            <div
              className="preview-image-frame"
              id="preview-image-container"
              style={{
                left: `${geometry.drawX}px`,
                top: `${geometry.drawY}px`,
                width: `${geometry.drawW}px`,
                height: `${geometry.drawH}px`,
                borderRadius: `${geometry.imageRadiusPx}px`,
                boxShadow: imageBoxShadow,
              }}
            >
              <img id="preview-img" src={loadedImage.src} alt="Preview Photo" />
            </div>
          ) : (
            <img
              id="preview-img"
              src={loadedImage.src}
              alt="Preview Photo"
              className="preview-img-fallback"
            />
          )}

          {captionPlan &&
            captionPlan.runs.map((run) => {
              const runStyle: CSSProperties = {
                top: `${run.y}px`,
                maxWidth: `${run.maxWidthPx}px`,
                fontSize: `${run.fontSizePx}px`,
                color: captionColor,
                opacity: baseCaptionOpacity * run.opacityMultiplier,
                textAlign: run.align,
                letterSpacing: '0',
              };

              if (run.fontKind === 'signature') {
                if (frameSettings.watermarkFont === 'EB Garamond') {
                  runStyle.fontFamily = "'EB Garamond', serif";
                  runStyle.fontStyle = 'italic';
                  runStyle.fontWeight = 400;
                } else if (frameSettings.watermarkFont === 'Alex Brush') {
                  runStyle.fontFamily = "'Alex Brush', cursive";
                  runStyle.fontStyle = 'normal';
                  runStyle.fontWeight = 400;
                } else {
                  runStyle.fontFamily = "'Inter', sans-serif";
                  runStyle.fontStyle = 'normal';
                  runStyle.fontWeight = 500;
                }
              } else if (run.fontKind === 'exif-primary') {
                runStyle.fontFamily = "'Inter', sans-serif";
                runStyle.fontStyle = 'normal';
                runStyle.fontWeight = 600;
                runStyle.fontVariantNumeric = 'tabular-nums';
              } else {
                runStyle.fontFamily = "'Inter', sans-serif";
                runStyle.fontStyle = 'normal';
                runStyle.fontWeight = 400;
                runStyle.fontVariantNumeric = 'tabular-nums';
              }

              if (run.align === 'center') {
                runStyle.left = `${run.x}px`;
                runStyle.transform = 'translate(-50%, -50%)';
              } else if (run.align === 'left') {
                runStyle.left = `${run.x}px`;
                runStyle.transform = 'translateY(-50%)';
              } else {
                runStyle.right = `${frameW - run.x}px`;
                runStyle.transform = 'translateY(-50%)';
              }

              return (
                <div
                  key={run.key}
                  id={run.fontKind === 'signature' ? 'preview-watermark' : undefined}
                  className="preview-watermark-overlay"
                  style={runStyle}
                >
                  {run.text}
                </div>
              );
            })}

          {isCarousel && carouselSettings.showGuides && (
            <div className="carousel-guides-overlay" aria-hidden="true">
              {Array.from({ length: carouselSettings.slideCount - 1 }, (_, k) => {
                const leftPct = ((k + 1) / carouselSettings.slideCount) * 100;
                return (
                  <div
                    key={`seam-${k + 1}`}
                    className="carousel-seam-line"
                    style={{ left: `${leftPct}%` }}
                  />
                );
              })}
              {Array.from({ length: carouselSettings.slideCount }, (_, k) => {
                const leftPct = (k / carouselSettings.slideCount) * 100;
                return (
                  <span
                    key={`slide-badge-${k + 1}`}
                    className="carousel-slide-badge"
                    style={{ left: `calc(${leftPct}% + 8px)` }}
                  >
                    {String(k + 1).padStart(2, '0')}
                  </span>
                );
              })}
            </div>
          )}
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
          <i className="fa-solid fa-circle-info" aria-hidden="true"></i> High-resolution exports
          render pixel-perfect frames locally at your photo&apos;s original resolution.
        </p>
      </footer>
    </section>
  );
}
