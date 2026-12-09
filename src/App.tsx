import { useMemo, useRef } from 'react';
import { Header } from './components/Header';
import { PreviewViewport } from './components/PreviewViewport';
import { Sidebar } from './components/Sidebar';
import { hasItemOverrides } from './engine/layout';
import { useExporter } from './hooks/useExporter';
import { useFramrApp } from './hooks/useFramrApp';

export function App() {
  const previewOuterRef = useRef<HTMLDivElement | null>(null);
  const exporter = useExporter();

  const framr = useFramrApp(exporter.isExporting, exporter.resetProgress);

  const failedCount = useMemo(
    () => framr.batchItems.reduce((acc, item) => acc + (item.status === 'error' ? 1 : 0), 0),
    [framr.batchItems],
  );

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

  const handleRetryFailed = () => {
    if (exporter.isExporting || failedCount === 0) return;
    void exporter.exportBatch(
      framr.batchItems,
      framr.frameSettings,
      framr.exportSettings,
      previewOuterRef,
      framr.updateBatchItemStatus,
      framr.resetBatchStatuses,
      { onlyFailed: true },
    );
  };

  return (
    <div className="app-container">
      <Header />
      <main className="app-main">
        <Sidebar
          mode={framr.mode}
          batchCount={framr.batchItems.length}
          failedCount={failedCount}
          activeSampleId={framr.singleImageMeta.sampleId}
          hasLoadedImage={Boolean(framr.loadedImage.element)}
          hasActiveBatchItem={Boolean(framr.activeBatchItem)}
          isExporting={exporter.isExporting}
          frameSettings={framr.frameSettings}
          effectiveFrameSettings={framr.effectiveFrameSettings}
          mattingScope={framr.mattingScope}
          hasPhotoOverrides={hasItemOverrides(framr.activeBatchItem)}
          imageScaleOverridden={framr.activeBatchItem?.overrides?.imageScale !== undefined}
          verticalOffsetOverridden={framr.activeBatchItem?.overrides?.verticalOffset !== undefined}
          exportSettings={framr.exportSettings}
          progress={exporter.progress}
          onModeChange={(nextMode) => framr.setMode(nextMode)}
          onFilesImport={framr.handleFilesImport}
          onSelectSample={framr.selectSample}
          onLoadSampleBatch={framr.loadSampleBatch}
          onApplyPreset={framr.applyPreset}
          onScopeChange={framr.setMattingScope}
          onUpdateFrame={framr.updateFrameSetting}
          onUpdatePhotoOverride={framr.updateActiveItemOverride}
          onResetPhotoOverrides={framr.resetActiveItemOverrides}
          onUpdateExport={framr.updateExportSetting}
          onDownload={handleDownload}
          onRetryFailed={handleRetryFailed}
          onCancelBatch={exporter.cancelBatchExport}
        />
        <PreviewViewport
          mode={framr.mode}
          frameSettings={framr.effectiveFrameSettings}
          loadedImage={framr.loadedImage}
          batchItems={framr.batchItems}
          activeBatchIndex={framr.activeBatchIndex}
          selectedIds={framr.selectedBatchIds}
          failedCount={failedCount}
          undoBanner={framr.undoBanner}
          isExporting={exporter.isExporting}
          previewOuterRef={previewOuterRef}
          onReset={framr.resetToDefaults}
          onSelectBatchItem={(idx, modifiers) => framr.selectBatchItem(idx, undefined, modifiers)}
          onRemoveBatchItem={framr.removeBatchItem}
          onRemoveSelected={framr.removeSelectedBatchItems}
          onClearSelection={framr.clearSelection}
          onReorderBatchItems={framr.reorderBatchItems}
          onAddFiles={framr.handleFilesImport}
          onClearBatch={framr.clearBatch}
          onLoadSampleBatch={framr.loadSampleBatch}
          onRetryFailed={handleRetryFailed}
          onUndo={framr.undoLastRemoval}
          onDismissUndo={framr.dismissUndo}
        />
      </main>
    </div>
  );
}

export default App;
