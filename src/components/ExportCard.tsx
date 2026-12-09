import type {
  AppMode,
  BatchExportMode,
  BatchProgressState,
  CarouselSlideCount,
  ExportFormat,
  ExportSettings,
} from '../types/framr';
import { SliderField } from './SliderField';

interface ExportCardProps {
  mode: AppMode;
  batchCount: number;
  carouselSlideCount: CarouselSlideCount;
  failedCount: number;
  hasLoadedImage: boolean;
  isExporting: boolean;
  exportSettings: ExportSettings;
  progress: BatchProgressState;
  onUpdateExport: (patch: Partial<ExportSettings>) => void;
  onDownload: () => void;
  onRetryFailed: () => void;
  onCancelBatch: () => void;
}

export function ExportCard({
  mode,
  batchCount,
  carouselSlideCount,
  failedCount,
  hasLoadedImage,
  isExporting,
  exportSettings,
  progress,
  onUpdateExport,
  onDownload,
  onRetryFailed,
  onCancelBatch,
}: ExportCardProps) {
  const isBatch = mode === 'batch';
  const isCarousel = mode === 'carousel';
  const showPackaging = isBatch || isCarousel;
  const isDisabled = isExporting || (isBatch ? batchCount === 0 : !hasLoadedImage);

  const renderButtonContent = () => {
    if (isExporting) {
      return (
        <>
          <i className="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i>{' '}
          {isBatch
            ? 'Processing Batch…'
            : isCarousel
              ? 'Rendering Slides…'
              : 'Rendering High-Res…'}
        </>
      );
    }

    if (isCarousel) {
      if (exportSettings.batchExportMode === 'zip') {
        return (
          <>
            <i className="fa-solid fa-file-zipper" aria-hidden="true"></i> Export{' '}
            {carouselSlideCount} Slides (ZIP)
          </>
        );
      }
      return (
        <>
          <i className="fa-solid fa-download" aria-hidden="true"></i> Export {carouselSlideCount}{' '}
          Slides
        </>
      );
    }

    if (!isBatch) {
      return (
        <>
          <i className="fa-solid fa-download" aria-hidden="true"></i> Download High-Res Photo
        </>
      );
    }

    if (batchCount === 0) {
      return (
        <>
          <i className="fa-solid fa-layer-group" aria-hidden="true"></i> Add Photos to Export Batch
        </>
      );
    }

    if (exportSettings.batchExportMode === 'zip') {
      return (
        <>
          <i className="fa-solid fa-file-zipper" aria-hidden="true"></i> Download Batch ZIP (
          {batchCount})
        </>
      );
    }

    return (
      <>
        <i className="fa-solid fa-download" aria-hidden="true"></i> Download All ({batchCount}{' '}
        {batchCount === 1 ? 'Photo' : 'Photos'})
      </>
    );
  };

  return (
    <div className="control-card download-card-main">
      <div className="card-header">
        <h2>Export</h2>
      </div>

      <div className="grid-2-col">
        <div className="input-group">
          <label htmlFor="export-format">File Format</label>
          <select
            id="export-format"
            value={exportSettings.exportFormat}
            onChange={(e) => onUpdateExport({ exportFormat: e.target.value as ExportFormat })}
          >
            <option value="image/jpeg">JPEG (.jpg)</option>
            <option value="image/png">PNG (.png)</option>
          </select>
        </div>

        {exportSettings.exportFormat === 'image/jpeg' && (
          <SliderField
            id="export-quality"
            label="JPEG Quality"
            valueText={`${exportSettings.exportQuality}%`}
            min={70}
            max={100}
            step={1}
            value={exportSettings.exportQuality}
            onChange={(v) => onUpdateExport({ exportQuality: Math.round(v) })}
            size="small"
            wrapperClassName="input-group"
            valueClassName="slider-value"
          />
        )}
      </div>

      {showPackaging && (
        <div className="input-group">
          <label htmlFor="batch-export-mode">
            {isCarousel ? 'Slide Output' : 'Batch Output'}
          </label>
          <select
            id="batch-export-mode"
            value={exportSettings.batchExportMode}
            onChange={(e) =>
              onUpdateExport({ batchExportMode: e.target.value as BatchExportMode })
            }
          >
            <option value="zip">Single ZIP Archive (.zip)</option>
            <option value="individual">Individual Files</option>
          </select>
        </div>
      )}

      {showPackaging && progress.visible && (
        <div className="batch-progress-panel">
          <div className="batch-progress-header">
            <label htmlFor="batch-progress-bar" className="batch-progress-label">
              {progress.label}
            </label>
            <span className="batch-progress-count">
              {progress.completed} / {progress.total}
            </span>
          </div>
          <progress
            id="batch-progress-bar"
            className="batch-progress-bar"
            value={progress.completed}
            max={Math.max(progress.total, 1)}
          />
          <div className="batch-status-live" role="status" aria-live="polite">
            {progress.liveStatus}
          </div>
        </div>
      )}

      <div className="download-actions-row">
        <button
          type="button"
          id="download-btn"
          className="primary-btn"
          disabled={isDisabled}
          onClick={onDownload}
        >
          {renderButtonContent()}
        </button>
        {isBatch && failedCount > 0 && !isExporting && (
          <button
            type="button"
            id="retry-failed-btn"
            className="secondary-btn"
            onClick={onRetryFailed}
          >
            <i className="fa-solid fa-rotate-right" aria-hidden="true"></i> Retry Failed (
            {failedCount})
          </button>
        )}
        {isBatch && progress.canCancel && (
          <button
            type="button"
            id="cancel-batch-btn"
            className="secondary-btn"
            disabled={progress.cancelling}
            onClick={onCancelBatch}
          >
            <i className="fa-solid fa-xmark" aria-hidden="true"></i> Cancel
          </button>
        )}
      </div>
    </div>
  );
}
