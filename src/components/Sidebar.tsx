import type { SamplePhoto } from '../constants/framr';
import type {
  AppMode,
  BatchItemOverrides,
  BatchProgressState,
  CaptionManualOverride,
  CarouselSettings,
  CarouselSlideCount,
  ExportSettings,
  FrameSettings,
  LoadedImageState,
  MattingEditScope,
  PhotoCaptionSource,
  PresetId,
} from '../types/framr';
import { CaptionCard } from './CaptionCard';
import { CarouselLayoutCard } from './CarouselLayoutCard';
import { ColorCard } from './ColorCard';
import { CornersShadowsCard } from './CornersShadowsCard';
import { ExportCard } from './ExportCard';
import { MattingSlidersCard } from './MattingSlidersCard';
import { PresetsCard } from './PresetsCard';
import { RatioCard } from './RatioCard';
import { UploadCard } from './UploadCard';

interface SidebarProps {
  mode: AppMode;
  batchCount: number;
  failedCount: number;
  activeSampleId: string | null;
  hasCustomSingleImage: boolean;
  loadedImage: LoadedImageState;
  hasLoadedImage: boolean;
  hasActiveBatchItem: boolean;
  isExporting: boolean;
  frameSettings: FrameSettings;
  effectiveFrameSettings: FrameSettings;
  carouselSettings: CarouselSettings;
  recommendedCarouselCount: CarouselSlideCount;
  captionSource: PhotoCaptionSource;
  mattingScope: MattingEditScope;
  hasPhotoOverrides: boolean;
  imageScaleOverridden: boolean;
  verticalOffsetOverridden: boolean;
  exportSettings: ExportSettings;
  progress: BatchProgressState;
  onModeChange: (mode: AppMode) => void;
  onFilesImport: (files: FileList | File[]) => void;
  onSelectSample: (sample: SamplePhoto) => void;
  onApplyPreset: (presetId: PresetId) => void;
  onScopeChange: (scope: MattingEditScope) => void;
  onUpdateFrame: (patch: Partial<FrameSettings>) => void;
  onUpdateCarousel: (patch: Partial<CarouselSettings>) => void;
  onUpdatePhotoOverride: (patch: Partial<BatchItemOverrides>) => void;
  onResetPhotoOverrides: () => void;
  onUpdateCaptionOverride: (patch: Partial<CaptionManualOverride>) => void;
  onResetCaptionOverride: () => void;
  onUpdateExport: (patch: Partial<ExportSettings>) => void;
  onDownload: () => void;
  onRetryFailed: () => void;
  onCancelBatch: () => void;
}

export function Sidebar({
  mode,
  batchCount,
  failedCount,
  activeSampleId,
  hasCustomSingleImage,
  loadedImage,
  hasLoadedImage,
  hasActiveBatchItem,
  isExporting,
  frameSettings,
  effectiveFrameSettings,
  carouselSettings,
  recommendedCarouselCount,
  captionSource,
  mattingScope,
  hasPhotoOverrides,
  imageScaleOverridden,
  verticalOffsetOverridden,
  exportSettings,
  progress,
  onModeChange,
  onFilesImport,
  onSelectSample,
  onApplyPreset,
  onScopeChange,
  onUpdateFrame,
  onUpdateCarousel,
  onUpdatePhotoOverride,
  onResetPhotoOverrides,
  onUpdateCaptionOverride,
  onResetCaptionOverride,
  onUpdateExport,
  onDownload,
  onRetryFailed,
  onCancelBatch,
}: SidebarProps) {
  return (
    <aside className="controls-sidebar" aria-label="Framing controls">
      <div className="sidebar-scroll-body">
        <UploadCard
          mode={mode}
          activeSampleId={activeSampleId}
          hasCustomSingleImage={hasCustomSingleImage}
          batchCount={batchCount}
          isExporting={isExporting}
          onModeChange={onModeChange}
          onFilesImport={onFilesImport}
          onSelectSample={onSelectSample}
        />

        <div className="customizer-sections">
          <PresetsCard mode={mode} frameSettings={frameSettings} onApplyPreset={onApplyPreset} />

          {mode === 'carousel' ? (
            <CarouselLayoutCard
              carouselSettings={carouselSettings}
              recommendedCount={recommendedCarouselCount}
              loadedImage={loadedImage}
              isExporting={isExporting}
              onUpdate={onUpdateCarousel}
            />
          ) : (
            <RatioCard
              canvasRatio={frameSettings.canvasRatio}
              onChangeRatio={(canvasRatio) => onUpdateFrame({ canvasRatio })}
            />
          )}

          <ColorCard
            borderColor={frameSettings.borderColor}
            onChangeColor={(borderColor) => onUpdateFrame({ borderColor })}
          />

          <MattingSlidersCard
            borderSize={frameSettings.borderSize}
            imageScale={effectiveFrameSettings.imageScale}
            verticalOffset={effectiveFrameSettings.verticalOffset}
            isBatchMode={mode === 'batch'}
            hasActiveBatchItem={hasActiveBatchItem}
            mattingScope={mattingScope}
            hasPhotoOverrides={hasPhotoOverrides}
            imageScaleOverridden={imageScaleOverridden}
            verticalOffsetOverridden={verticalOffsetOverridden}
            onScopeChange={onScopeChange}
            onUpdate={onUpdateFrame}
            onUpdatePhotoOverride={onUpdatePhotoOverride}
            onResetPhotoOverrides={onResetPhotoOverrides}
          />

          <CornersShadowsCard
            frameRounding={frameSettings.frameRounding}
            imageRounding={frameSettings.imageRounding}
            shadowBlur={frameSettings.shadowBlur}
            shadowOpacity={frameSettings.shadowOpacity}
            onUpdate={onUpdateFrame}
          />

          {mode !== 'carousel' && (
            <CaptionCard
              frameSettings={frameSettings}
              captionSource={captionSource}
              onUpdate={onUpdateFrame}
              onUpdateCaptionOverride={onUpdateCaptionOverride}
              onResetCaptionOverride={onResetCaptionOverride}
            />
          )}
        </div>
      </div>

      <div className="sidebar-export-dock">
        <ExportCard
          mode={mode}
          batchCount={batchCount}
          carouselSlideCount={carouselSettings.slideCount}
          failedCount={failedCount}
          hasLoadedImage={hasLoadedImage}
          isExporting={isExporting}
          exportSettings={exportSettings}
          progress={progress}
          onUpdateExport={onUpdateExport}
          onDownload={onDownload}
          onRetryFailed={onRetryFailed}
          onCancelBatch={onCancelBatch}
        />
      </div>
    </aside>
  );
}
