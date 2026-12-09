import type { SamplePhoto } from '../constants/framr';
import type {
  AppMode,
  BatchProgressState,
  ExportSettings,
  FrameSettings,
  PresetId,
} from '../types/framr';
import { ColorCard } from './ColorCard';
import { CornersShadowsCard } from './CornersShadowsCard';
import { ExportCard } from './ExportCard';
import { MattingSlidersCard } from './MattingSlidersCard';
import { PresetsCard } from './PresetsCard';
import { RatioCard } from './RatioCard';
import { UploadCard } from './UploadCard';
import { WatermarkCard } from './WatermarkCard';

interface SidebarProps {
  mode: AppMode;
  batchCount: number;
  activeSampleId: string | null;
  hasLoadedImage: boolean;
  isExporting: boolean;
  frameSettings: FrameSettings;
  exportSettings: ExportSettings;
  progress: BatchProgressState;
  onModeChange: (mode: AppMode) => void;
  onFilesImport: (files: FileList | File[]) => void;
  onSelectSample: (sample: SamplePhoto) => void;
  onLoadSampleBatch: () => void;
  onClearBatch: () => void;
  onApplyPreset: (presetId: PresetId) => void;
  onUpdateFrame: (patch: Partial<FrameSettings>) => void;
  onUpdateExport: (patch: Partial<ExportSettings>) => void;
  onDownload: () => void;
  onCancelBatch: () => void;
}

export function Sidebar({
  mode,
  batchCount,
  activeSampleId,
  hasLoadedImage,
  isExporting,
  frameSettings,
  exportSettings,
  progress,
  onModeChange,
  onFilesImport,
  onSelectSample,
  onLoadSampleBatch,
  onClearBatch,
  onApplyPreset,
  onUpdateFrame,
  onUpdateExport,
  onDownload,
  onCancelBatch,
}: SidebarProps) {
  return (
    <section className="controls-sidebar">
      <UploadCard
        mode={mode}
        batchCount={batchCount}
        activeSampleId={activeSampleId}
        isExporting={isExporting}
        onModeChange={onModeChange}
        onFilesImport={onFilesImport}
        onSelectSample={onSelectSample}
        onLoadSampleBatch={onLoadSampleBatch}
        onClearBatch={onClearBatch}
      />

      <div className="customizer-sections">
        <PresetsCard onApplyPreset={onApplyPreset} />

        <RatioCard
          canvasRatio={frameSettings.canvasRatio}
          onChangeRatio={(canvasRatio) => onUpdateFrame({ canvasRatio })}
        />

        <ColorCard
          borderColor={frameSettings.borderColor}
          onChangeColor={(borderColor) => onUpdateFrame({ borderColor })}
        />

        <MattingSlidersCard
          borderSize={frameSettings.borderSize}
          imageScale={frameSettings.imageScale}
          verticalOffset={frameSettings.verticalOffset}
          onUpdate={onUpdateFrame}
        />

        <CornersShadowsCard
          frameRounding={frameSettings.frameRounding}
          imageRounding={frameSettings.imageRounding}
          shadowBlur={frameSettings.shadowBlur}
          shadowOpacity={frameSettings.shadowOpacity}
          onUpdate={onUpdateFrame}
        />

        <WatermarkCard
          watermarkActive={frameSettings.watermarkActive}
          watermarkText={frameSettings.watermarkText}
          watermarkFont={frameSettings.watermarkFont}
          watermarkPosition={frameSettings.watermarkPosition}
          watermarkSize={frameSettings.watermarkSize}
          watermarkOpacity={frameSettings.watermarkOpacity}
          onUpdate={onUpdateFrame}
        />

        <ExportCard
          mode={mode}
          batchCount={batchCount}
          hasLoadedImage={hasLoadedImage}
          isExporting={isExporting}
          exportSettings={exportSettings}
          progress={progress}
          onUpdateExport={onUpdateExport}
          onDownload={onDownload}
          onCancelBatch={onCancelBatch}
        />
      </div>
    </section>
  );
}
