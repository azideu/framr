import { RATIO_OPTIONS } from '../constants/framr';
import type { CanvasRatio } from '../types/framr';

interface RatioCardProps {
  canvasRatio: CanvasRatio;
  onChangeRatio: (ratio: CanvasRatio) => void;
}

export function RatioCard({ canvasRatio, onChangeRatio }: RatioCardProps) {
  return (
    <div className="control-card">
      <div className="card-header">
        <h2>Canvas Aspect Ratio</h2>
      </div>
      <div className="ratio-selectors">
        {RATIO_OPTIONS.map((option) => {
          const isActive = canvasRatio === option.value;
          return (
            <button
              key={option.value}
              type="button"
              className={`ratio-btn${isActive ? ' active' : ''}`}
              aria-pressed={isActive}
              onClick={() => onChangeRatio(option.value)}
            >
              <span className={`ratio-shape ${option.shapeClass}`}>
                {option.value === 'original' && (
                  <i className="fa-solid fa-expand" aria-hidden="true"></i>
                )}
              </span>
              <span className="ratio-name">{option.name}</span>
              <span className="ratio-desc">{option.desc}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
