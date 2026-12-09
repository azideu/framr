import { useEffect, useRef } from 'react';
import type { BatchItem } from '../types/framr';

interface BatchFilmstripProps {
  items: BatchItem[];
  activeIndex: number;
  isExporting: boolean;
  onSelect: (index: number) => void;
  onRemove: (index: number) => void;
}

export function BatchFilmstrip({
  items,
  activeIndex,
  isExporting,
  onSelect,
  onRemove,
}: BatchFilmstripProps) {
  const itemRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const count = items.length;

  useEffect(() => {
    if (activeIndex < 0 || activeIndex >= items.length) return;
    const activeItem = items[activeIndex];
    const el = itemRefs.current.get(activeItem.id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
  }, [activeIndex, items]);

  return (
    <div className="batch-filmstrip-container">
      <div className="batch-filmstrip-header">
        <div className="batch-filmstrip-title">
          <span>Batch Queue</span>
          <span className="batch-filmstrip-counter">
            {count} {count === 1 ? 'item' : 'items'}
          </span>
        </div>
        <div className="batch-filmstrip-nav">
          <button
            type="button"
            className="filmstrip-nav-btn"
            title="Previous Photo"
            aria-label="Previous queued photo"
            disabled={count <= 1 || activeIndex <= 0}
            onClick={() => onSelect(activeIndex - 1)}
          >
            <i className="fa-solid fa-chevron-left" aria-hidden="true"></i>
          </button>
          <button
            type="button"
            className="filmstrip-nav-btn"
            title="Next Photo"
            aria-label="Next queued photo"
            disabled={count <= 1 || activeIndex >= count - 1}
            onClick={() => onSelect(activeIndex + 1)}
          >
            <i className="fa-solid fa-chevron-right" aria-hidden="true"></i>
          </button>
        </div>
      </div>

      <div
        className={`batch-filmstrip-track${isExporting ? ' is-exporting' : ''}`}
        role="listbox"
        aria-label="Queued photos"
      >
        {count === 0 ? (
          <div className="filmstrip-empty">
            Drop multiple photos on the left or click &quot;Load Sample Set (2)&quot; to queue
            images.
          </div>
        ) : (
          items.map((item, idx) => {
            const isActive = idx === activeIndex;
            const isLoadingThumb = Boolean(item.file && !item.thumbUrl);
            const thumbSrc = item.thumbUrl ?? (!item.file ? item.src : undefined);

            return (
              <div
                key={item.id}
                ref={(el) => {
                  if (el) itemRefs.current.set(item.id, el);
                  else itemRefs.current.delete(item.id);
                }}
                className={`filmstrip-item${isActive ? ' active' : ''}`}
                role="option"
                tabIndex={0}
                aria-selected={isActive}
                title={item.name}
                onClick={() => onSelect(idx)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(idx);
                  }
                }}
              >
                <div className={`filmstrip-thumb-wrap${isLoadingThumb ? ' loading' : ''}`}>
                  <img src={thumbSrc} alt={item.name} loading="lazy" />
                </div>
                <span className="filmstrip-name">{item.name}</span>

                {item.status !== 'idle' && (
                  <span className={`filmstrip-status-badge ${item.status}`}>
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
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(idx);
                  }}
                >
                  <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
