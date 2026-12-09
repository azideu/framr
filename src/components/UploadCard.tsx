import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { SAMPLES, type SamplePhoto } from '../constants/framr';
import type { AppMode } from '../types/framr';

interface UploadCardProps {
  mode: AppMode;
  batchCount: number;
  activeSampleId: string | null;
  isExporting: boolean;
  onModeChange: (mode: AppMode) => void;
  onFilesImport: (files: FileList | File[]) => void;
  onSelectSample: (sample: SamplePhoto) => void;
  onLoadSampleBatch: () => void;
  onClearBatch: () => void;
}

export function UploadCard({
  mode,
  batchCount,
  activeSampleId,
  isExporting,
  onModeChange,
  onFilesImport,
  onSelectSample,
  onLoadSampleBatch,
  onClearBatch,
}: UploadCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const isBatch = mode === 'batch';

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesImport(e.target.files);
    }
    e.target.value = '';
  };

  const handleDragEnterOrOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      onFilesImport(e.dataTransfer.files);
    }
  };

  return (
    <div className="control-card upload-card">
      <div className="card-header card-header-split">
        <div className="card-header-title">
          <span className="step-num">1</span>
          <h2 id="upload-card-title">{isBatch ? 'Import Photos' : 'Import Photo'}</h2>
        </div>
        <div className="mode-switcher" role="group" aria-label="Editing mode">
          <button
            type="button"
            className={`mode-btn${!isBatch ? ' active' : ''}`}
            aria-pressed={!isBatch}
            disabled={isExporting}
            onClick={() => onModeChange('single')}
          >
            Single
          </button>
          <button
            type="button"
            className={`mode-btn${isBatch ? ' active' : ''}`}
            aria-pressed={isBatch}
            disabled={isExporting}
            onClick={() => onModeChange('batch')}
          >
            Batch
          </button>
        </div>
      </div>

      <div
        className={`drop-zone${isDragOver ? ' drag-over' : ''}`}
        onDragEnter={handleDragEnterOrOver}
        onDragOver={handleDragEnterOrOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          type="file"
          id="image-input"
          accept="image/*"
          multiple
          className="file-input"
          disabled={isExporting}
          onChange={handleFileChange}
        />
        <div className="drop-zone-content">
          <i className="fa-solid fa-cloud-arrow-up upload-icon" aria-hidden="true"></i>
          <p className="upload-text">
            {isBatch ? 'Drag & drop multiple images here' : 'Drag & drop your image here'}
          </p>
          <p className="upload-subtext">
            or <span>{isBatch ? 'browse multiple files' : 'browse files'}</span>
          </p>
          <p className="upload-formats">
            {isBatch
              ? 'Select multiple JPG, PNG, WebP (Batch high-res export)'
              : 'Supports JPG, PNG, WebP (High-Res preserved)'}
          </p>
        </div>
      </div>

      {isBatch && (
        <div className="batch-sidebar-summary">
          <div className="batch-summary-info">
            <span className="batch-count-badge">
              {batchCount} {batchCount === 1 ? 'photo' : 'photos'}
            </span>
            <span className="batch-summary-hint">All border settings apply to every photo</span>
          </div>
          <div className="batch-summary-actions">
            <button
              type="button"
              className="batch-action-btn"
              disabled={isExporting}
              onClick={() => fileInputRef.current?.click()}
            >
              <i className="fa-solid fa-plus" aria-hidden="true"></i> Add
            </button>
            <button
              type="button"
              className="batch-action-btn danger"
              disabled={batchCount === 0 || isExporting}
              onClick={onClearBatch}
            >
              <i className="fa-solid fa-trash-can" aria-hidden="true"></i> Clear
            </button>
          </div>
        </div>
      )}

      <div className="sample-images-section">
        <p className="section-label">Or try a sample photo:</p>
        <div className="sample-thumbnails">
          {SAMPLES.map((sample) => {
            const isActive = !isBatch && activeSampleId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                className={`sample-thumb-btn${isActive ? ' active' : ''}`}
                style={{ backgroundImage: `url(${sample.src})` }}
                disabled={isExporting}
                onClick={() => onSelectSample(sample)}
              >
                <span className="thumb-label">{sample.label}</span>
              </button>
            );
          })}
        </div>
        {isBatch && (
          <button
            type="button"
            className="sample-batch-btn"
            disabled={isExporting}
            onClick={onLoadSampleBatch}
          >
            <i className="fa-solid fa-layer-group" aria-hidden="true"></i> Load Sample Set (2)
          </button>
        )}
      </div>
    </div>
  );
}
