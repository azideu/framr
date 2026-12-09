import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { SAMPLES, type SamplePhoto } from '../constants/framr';
import type { AppMode } from '../types/framr';

interface UploadCardProps {
  mode: AppMode;
  activeSampleId: string | null;
  hasCustomSingleImage: boolean;
  batchCount: number;
  isExporting: boolean;
  onModeChange: (mode: AppMode) => void;
  onFilesImport: (files: FileList | File[]) => void;
  onSelectSample: (sample: SamplePhoto) => void;
}

export function UploadCard({
  mode,
  activeSampleId,
  hasCustomSingleImage,
  batchCount,
  isExporting,
  onModeChange,
  onFilesImport,
  onSelectSample,
}: UploadCardProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const isBatch = mode === 'batch';
  const isCarousel = mode === 'carousel';
  const isCompactDrop = isBatch ? batchCount > 0 : hasCustomSingleImage;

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
        <h2 id="upload-card-title">{isBatch ? 'Import Photos' : 'Import Photo'}</h2>
        <div className="mode-switcher" role="group" aria-label="Editing mode">
          <button
            type="button"
            className={`mode-btn${mode === 'single' ? ' active' : ''}`}
            aria-pressed={mode === 'single'}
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
          <button
            type="button"
            className={`mode-btn${isCarousel ? ' active' : ''}`}
            aria-pressed={isCarousel}
            disabled={isExporting}
            onClick={() => onModeChange('carousel')}
          >
            Carousel
          </button>
        </div>
      </div>

      <div
        className={`drop-zone${isDragOver ? ' drag-over' : ''}${isCompactDrop ? ' compact' : ''}`}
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
          multiple={!isCarousel}
          aria-label={
            isBatch
              ? 'Import photos for batch framing'
              : isCarousel
                ? 'Import wide photo for carousel split'
                : 'Import photo'
          }
          className="file-input"
          disabled={isExporting}
          onChange={handleFileChange}
        />
        <div className="drop-zone-content">
          <i className="fa-solid fa-folder-open upload-icon" aria-hidden="true"></i>
          <p className="upload-text">
            {isBatch
              ? 'Drop multiple photos here'
              : isCarousel
                ? 'Drop a wide photo or panorama'
                : 'Drop a photo here'}
          </p>
          <p className="upload-subtext">
            or <span>{isBatch ? 'choose local files' : 'choose local file'}</span>
          </p>
          <p className="upload-formats">
            <i className="fa-solid fa-lock" aria-hidden="true"></i> 100% local · Photos never leave
            your browser
          </p>
        </div>
      </div>

      <div className="sample-images-section">
        <p className="section-label">
          {isBatch ? 'Or add sample photos to queue:' : 'Or try a sample photo:'}
        </p>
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
      </div>
    </div>
  );
}
