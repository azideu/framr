import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { hasItemOverrides } from '../engine/layout';
import { formatFilmstripFilename } from '../engine/zip';
import type { SelectModifiers } from '../hooks/useFramrApp';
import type { BatchItem, BatchUndoState } from '../types/framr';

interface BatchFilmstripProps {
  items: BatchItem[];
  activeIndex: number;
  selectedIds: Set<number>;
  failedCount: number;
  isExporting: boolean;
  undoBanner: BatchUndoState;
  onSelect: (index: number, modifiers?: SelectModifiers) => void;
  onRemove: (index: number) => void;
  onRemoveSelected: () => void;
  onClearSelection: () => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onAddFiles: (files: FileList | File[]) => void;
  onClearBatch: () => void;
  onLoadSampleBatch: () => void;
  onRetryFailed: () => void;
  onUndo: () => void;
  onDismissUndo: () => void;
}

export function BatchFilmstrip({
  items,
  activeIndex,
  selectedIds,
  failedCount,
  isExporting,
  undoBanner,
  onSelect,
  onRemove,
  onRemoveSelected,
  onClearSelection,
  onReorder,
  onAddFiles,
  onClearBatch,
  onLoadSampleBatch,
  onRetryFailed,
  onUndo,
  onDismissUndo,
}: BatchFilmstripProps) {
  const itemRefs = useRef<Map<number, HTMLLIElement>>(new Map());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastScrolledIdRef = useRef<number | null>(null);
  const dragDepthRef = useRef(0);

  const [isExternalDragOver, setIsExternalDragOver] = useState(false);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const count = items.length;
  const customizedCount = items.reduce((acc, item) => acc + (hasItemOverrides(item) ? 1 : 0), 0);
  const selectionCount = selectedIds.size;

  useEffect(() => {
    if (count <= 1 || isExporting) {
      setConfirmingClear(false);
    }
  }, [count, isExporting]);

  useEffect(() => {
    if (!confirmingClear) return;
    const timer = window.setTimeout(() => setConfirmingClear(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmingClear]);

  useEffect(() => {
    if (activeIndex < 0 || activeIndex >= items.length) {
      lastScrolledIdRef.current = null;
      return;
    }
    const activeItem = items[activeIndex];
    if (lastScrolledIdRef.current === activeItem.id) return;
    lastScrolledIdRef.current = activeItem.id;

    const el = itemRefs.current.get(activeItem.id);
    if (el) {
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'nearest',
        inline: 'nearest',
      });
    }
  }, [activeIndex, items]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onAddFiles(e.target.files);
    }
    e.target.value = '';
  };

  const isExternalFileDrag = (e: DragEvent) =>
    draggingIndex === null && Array.from(e.dataTransfer?.types ?? []).includes('Files');

  const handleContainerDragEnter = (e: DragEvent<HTMLDivElement>) => {
    if (!isExternalFileDrag(e) || isExporting) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setIsExternalDragOver(true);
  };

  const handleContainerDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!isExternalFileDrag(e)) return;
    e.preventDefault();
  };

  const handleContainerDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!isExternalFileDrag(e)) return;
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsExternalDragOver(false);
    }
  };

  const handleContainerDrop = (e: DragEvent<HTMLDivElement>) => {
    if (draggingIndex !== null) return;
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsExternalDragOver(false);
    if (isExporting) return;
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      onAddFiles(e.dataTransfer.files);
    }
  };

  const handleClearClick = () => {
    if (isExporting || count === 0) return;
    if (count === 1 || confirmingClear) {
      setConfirmingClear(false);
      onClearBatch();
    } else {
      setConfirmingClear(true);
    }
  };

  const counterText =
    count > 0 && activeIndex >= 0
      ? `${String(activeIndex + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`
      : '0 photos';

  const scopePillText =
    customizedCount > 0 ? `${customizedCount} customized` : 'Shared framing';

  const activeItem =
    activeIndex >= 0 && activeIndex < items.length ? items[activeIndex] : null;

  return (
    <div
      className={`batch-filmstrip-container${isExternalDragOver ? ' drag-over' : ''}`}
      onDragEnter={handleContainerDragEnter}
      onDragOver={handleContainerDragOver}
      onDragLeave={handleContainerDragLeave}
      onDrop={handleContainerDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        aria-label="Add photos to batch queue"
        disabled={isExporting}
        onChange={handleFileChange}
      />

      <div className="batch-filmstrip-header">
        <div className="batch-filmstrip-title">
          <span>Batch Queue</span>
          <span className="batch-filmstrip-counter">{counterText}</span>
          <span className="batch-scope-pill">{scopePillText}</span>
        </div>

        <div className="batch-filmstrip-actions">
          {failedCount > 0 && !isExporting && (
            <button
              type="button"
              className="filmstrip-action-btn retry"
              onClick={onRetryFailed}
            >
              <i className="fa-solid fa-rotate-right" aria-hidden="true"></i> Retry Failed (
              {failedCount})
            </button>
          )}

          {selectionCount > 0 ? (
            <div className="filmstrip-selection-group" role="group" aria-label="Selection actions">
              <span className="filmstrip-selection-count">{selectionCount} selected</span>
              <button
                type="button"
                className="filmstrip-action-btn danger confirm"
                disabled={isExporting}
                onClick={onRemoveSelected}
              >
                <i className="fa-solid fa-trash-can" aria-hidden="true"></i> Remove Selected
              </button>
              <button
                type="button"
                className="filmstrip-action-btn"
                onClick={onClearSelection}
              >
                Cancel
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                className="filmstrip-action-btn"
                disabled={isExporting}
                onClick={() => fileInputRef.current?.click()}
              >
                <i className="fa-solid fa-plus" aria-hidden="true"></i> Add
              </button>

              {confirmingClear ? (
                <div
                  className="filmstrip-confirm-group"
                  role="group"
                  aria-label="Confirm clear batch"
                >
                  <button
                    type="button"
                    className="filmstrip-action-btn danger confirm"
                    disabled={isExporting}
                    onClick={handleClearClick}
                  >
                    Clear {count}?
                  </button>
                  <button
                    type="button"
                    className="filmstrip-action-btn"
                    onClick={() => setConfirmingClear(false)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="filmstrip-action-btn danger"
                  disabled={count === 0 || isExporting}
                  onClick={handleClearClick}
                >
                  <i className="fa-solid fa-trash-can" aria-hidden="true"></i> Clear
                </button>
              )}
            </>
          )}

          {count > 1 && (
            <span
              className="filmstrip-kbd-hint"
              aria-hidden="true"
              title="Arrow keys step frames · Alt+Arrow keys reorder"
            >
              <kbd>←</kbd>
              <kbd>→</kbd>
            </span>
          )}

          <div className="batch-filmstrip-nav">
            <button
              type="button"
              className="filmstrip-nav-btn"
              title="Previous Photo (Left Arrow)"
              aria-label="Previous queued photo"
              disabled={count <= 1 || activeIndex <= 0}
              onClick={() => onSelect(activeIndex - 1)}
            >
              <i className="fa-solid fa-chevron-left" aria-hidden="true"></i>
            </button>
            <button
              type="button"
              className="filmstrip-nav-btn"
              title="Next Photo (Right Arrow)"
              aria-label="Next queued photo"
              disabled={count <= 1 || activeIndex >= count - 1}
              onClick={() => onSelect(activeIndex + 1)}
            >
              <i className="fa-solid fa-chevron-right" aria-hidden="true"></i>
            </button>
          </div>
        </div>
      </div>

      {undoBanner && (
        <div className="batch-undo-bar" role="status" aria-live="polite">
          <span className="batch-undo-msg">{undoBanner.message}</span>
          <div className="batch-undo-actions">
            <button type="button" className="batch-undo-btn" onClick={onUndo}>
              Undo
            </button>
            <button
              type="button"
              className="batch-undo-dismiss"
              aria-label="Dismiss undo notice"
              onClick={onDismissUndo}
            >
              <i className="fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
          </div>
        </div>
      )}

      {activeItem?.status === 'error' && activeItem.errorMessage && (
        <div className="batch-item-error-bar" role="alert">
          <i className="fa-solid fa-circle-exclamation" aria-hidden="true"></i>
          <span>
            {activeItem.name}: {activeItem.errorMessage}
          </span>
        </div>
      )}

      {count === 0 ? (
        <div className="filmstrip-empty">
          <span>Drop photos here or click + Add to build your batch.</span>
          <button
            type="button"
            className="filmstrip-empty-sample-btn"
            disabled={isExporting}
            onClick={onLoadSampleBatch}
          >
            <i className="fa-solid fa-layer-group" aria-hidden="true"></i> Load Sample Set (2)
          </button>
        </div>
      ) : (
        <ul
          className={`batch-filmstrip-track${isExporting ? ' is-exporting' : ''}`}
          aria-label="Queued photos"
        >
          {items.map((item, idx) => {
            const isActive = idx === activeIndex;
            const isSelected = selectedIds.has(item.id);
            const isCustomized = hasItemOverrides(item);
            const isLoadingThumb = Boolean(item.file && !item.thumbUrl);
            const thumbSrc = item.thumbUrl ?? (!item.file ? item.src : undefined);
            const indexLabel = String(idx + 1).padStart(2, '0');
            const displayName = formatFilmstripFilename(item.name);

            const isDragging = draggingIndex === idx;
            const isDropBefore =
              draggingIndex !== null && dragOverIndex === idx && draggingIndex > idx;
            const isDropAfter =
              draggingIndex !== null && dragOverIndex === idx && draggingIndex < idx;

            const statusLabel =
              item.status === 'processing'
                ? `Rendering ${item.name}`
                : item.status === 'done'
                  ? `Exported ${item.name}`
                  : item.status === 'error'
                    ? item.errorMessage
                      ? `Export failed: ${item.errorMessage}`
                      : `Export failed for ${item.name}`
                    : '';

            const itemClasses = [
              'filmstrip-item',
              isDragging ? 'dragging' : '',
              isDropBefore ? 'drop-before' : '',
              isDropAfter ? 'drop-after' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <li
                key={item.id}
                ref={(el) => {
                  if (el) itemRefs.current.set(item.id, el);
                  else itemRefs.current.delete(item.id);
                }}
                className={itemClasses}
                draggable={!isExporting}
                onDragStart={(e) => {
                  if (isExporting) {
                    e.preventDefault();
                    return;
                  }
                  setDraggingIndex(idx);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(item.id));
                }}
                onDragOver={(e) => {
                  if (draggingIndex === null) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverIndex !== idx) {
                    setDragOverIndex(idx);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverIndex === idx) {
                    setDragOverIndex(null);
                  }
                }}
                onDrop={(e) => {
                  if (draggingIndex === null) return;
                  e.preventDefault();
                  e.stopPropagation();
                  const from = draggingIndex;
                  setDraggingIndex(null);
                  setDragOverIndex(null);
                  if (from !== idx) {
                    onReorder(from, idx);
                  }
                }}
                onDragEnd={() => {
                  setDraggingIndex(null);
                  setDragOverIndex(null);
                }}
              >
                <button
                  type="button"
                  className={`filmstrip-select-btn${isActive ? ' active' : ''}${
                    isSelected ? ' selected' : ''
                  }`}
                  aria-current={isActive ? 'true' : undefined}
                  aria-label={`Photo ${indexLabel}: ${item.name}${
                    isCustomized ? ' (custom framing)' : ''
                  }`}
                  title={`${item.name} — Drag to reorder, Shift-click to multi-select`}
                  onClick={(e) =>
                    onSelect(idx, {
                      shiftKey: e.shiftKey,
                      metaKey: e.metaKey,
                      ctrlKey: e.ctrlKey,
                    })
                  }
                >
                  <div className={`filmstrip-thumb-wrap${isLoadingThumb ? ' loading' : ''}`}>
                    {thumbSrc && <img src={thumbSrc} alt="" loading="lazy" />}
                    {isCustomized && (
                      <span
                        className="filmstrip-override-dot"
                        role="img"
                        aria-label="Custom zoom or vertical offset"
                        title="Custom zoom / vertical offset"
                      />
                    )}
                  </div>
                  <span className="filmstrip-meta-row">
                    <span className="filmstrip-index">{indexLabel}</span>
                    <span className="filmstrip-name">{displayName}</span>
                  </span>
                </button>

                {isSelected && (
                  <span className="filmstrip-selected-badge" aria-hidden="true">
                    <i className="fa-solid fa-check"></i>
                  </span>
                )}

                {item.status !== 'idle' && (
                  <span
                    className={`filmstrip-status-badge ${item.status}`}
                    role="img"
                    aria-label={statusLabel}
                    title={statusLabel}
                  >
                    {item.status === 'processing' && (
                      <i className="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i>
                    )}
                    {item.status === 'done' && (
                      <i className="fa-solid fa-check" aria-hidden="true"></i>
                    )}
                    {item.status === 'error' && (
                      <i className="fa-solid fa-exclamation" aria-hidden="true"></i>
                    )}
                  </span>
                )}

                <button
                  type="button"
                  className="filmstrip-remove-btn"
                  title={`Remove ${item.name}`}
                  aria-label={`Remove ${item.name}`}
                  disabled={isExporting}
                  onClick={() => onRemove(idx)}
                >
                  <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
