import { useRef } from 'react';
import { Header } from './components/Header';
import { PreviewViewport } from './components/PreviewViewport';
import { Sidebar } from './components/Sidebar';
import { useExporter } from './hooks/useExporter';
import { useFramrApp } from './hooks/useFramrApp';

export function App() {
  const previewOuterRef = useRef<HTMLDivElement | null>(null);
  const exporter = useExporter();

  const framr = useFramrApp(exporter.isExporting, exporter.resetProgress);

  const handleDownload = () => {
    if (exporter.isExporting) return;
    if (framr.mode === 'batch') {
      void exporter.exportBatch(
        framr.batchItems,
        framr.frameSettings,
        framr.exportSettings,
        previewOuterRef,
        framr.updateBatchItemStatus,
        framr.resetBatchStatuses,
      );
    } else {
      void exporter.exportSingle(
        framr.loadedImage,
        framr.frameSettings,
        framr.exportSettings,
        previewOuterRef,
      );
    }
  };

  return (
    <div className="app-container">
      <Header />
      <main className="app-main">
        <Sidebar
          mode={framr.mode}
          batchCount={framr.batchItems.length}
          activeSampleId={framr.singleImageMeta.sampleId}
          hasLoadedImage={Boolean(framr.loadedImage.element)}
          isExporting={exporter.isExporting}
          frameSettings={framr.frameSettings}
          exportSettings={framr.exportSettings}
          progress={exporter.progress}
          onModeChange={(nextMode) => framr.setMode(nextMode)}
          onFilesImport={framr.handleFilesImport}
          onSelectSample={framr.selectSample}
          onLoadSampleBatch={framr.loadSampleBatch}
          onClearBatch={framr.clearBatch}
          onApplyPreset={framr.applyPreset}
          onUpdateFrame={framr.updateFrameSetting}
          onUpdateExport={framr.updateExportSetting}
          onDownload={handleDownload}
          onCancelBatch={exporter.cancelBatchExport}
        />
        <PreviewViewport
          mode={framr.mode}
          frameSettings={framr.frameSettings}
          loadedImage={framr.loadedImage}
          batchItems={framr.batchItems}
          activeBatchIndex={framr.activeBatchIndex}
          isExporting={exporter.isExporting}
          previewOuterRef={previewOuterRef}
          onReset={framr.resetToDefaults}
          onSelectBatchItem={(idx) => framr.selectBatchItem(idx)}
          onRemoveBatchItem={framr.removeBatchItem}
        />
      </main>
    </div>
  );
}

export default App;
