import { CAROUSEL_SLIDE_COUNTS, CAROUSEL_SLIDE_RATIOS } from '../constants/framr';
import type { CarouselSettings, CarouselSlideCount, LoadedImageState } from '../types/framr';

interface CarouselLayoutCardProps {
  carouselSettings: CarouselSettings;
  recommendedCount: CarouselSlideCount;
  loadedImage: LoadedImageState;
  isExporting: boolean;
  onUpdate: (patch: Partial<CarouselSettings>) => void;
}

export function CarouselLayoutCard({
  carouselSettings,
  recommendedCount,
  loadedImage,
  isExporting,
  onUpdate,
}: CarouselLayoutCardProps) {
  const hasPortraitWarning =
    loadedImage.width > 0 &&
    loadedImage.height > 0 &&
    loadedImage.width / loadedImage.height < 1.05;

  return (
    <div className="control-card">
      <div className="card-header card-header-split">
        <h2>Carousel Layout</h2>
        {!carouselSettings.autoCount ? (
          <button
            type="button"
            className="text-btn"
            disabled={isExporting}
            onClick={() => onUpdate({ autoCount: true })}
          >
            Auto ({recommendedCount})
          </button>
        ) : (
          <span className="carousel-auto-pill">Auto · {recommendedCount} Slides</span>
        )}
      </div>

      <div className="carousel-subsection">
        <span className="carousel-sub-label">Slide Aspect</span>
        <div className="ratio-selectors">
          {CAROUSEL_SLIDE_RATIOS.map((option) => {
            const isActive = carouselSettings.slideRatio === option.value;
            return (
              <button
                key={option.value}
                type="button"
                className={`ratio-btn${isActive ? ' active' : ''}`}
                aria-pressed={isActive}
                disabled={isExporting}
                onClick={() => onUpdate({ slideRatio: option.value })}
              >
                <span className={`ratio-shape ${option.shapeClass}`}></span>
                <span className="ratio-name">{option.name}</span>
                <span className="ratio-desc">{option.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="carousel-subsection">
        <span className="carousel-sub-label">Slide Count</span>
        <div className="carousel-count-grid" role="group" aria-label="Slide count">
          {CAROUSEL_SLIDE_COUNTS.map((count) => {
            const isActive = carouselSettings.slideCount === count;
            const isRec = recommendedCount === count;
            return (
              <button
                key={count}
                type="button"
                className={`carousel-count-btn${isActive ? ' active' : ''}`}
                aria-pressed={isActive}
                disabled={isExporting}
                title={isRec ? `Recommended for this photo (${count} slides)` : `${count} slides`}
                onClick={() => onUpdate({ slideCount: count })}
              >
                <span className="carousel-count-num">{count}</span>
                {isRec && (
                  <span className="carousel-count-rec" aria-label="recommended">
                    Rec
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {hasPortraitWarning ? (
        <p className="carousel-helper-note warning" role="note">
          Portrait or square photo — side matte stays wider across {carouselSettings.slideCount}{' '}
          slides unless you zoom in with Image Scale or switch to Single.
        </p>
      ) : (
        <p className="carousel-helper-note">
          Continuous outer gallery matte across seams · Set Border Thickness to 0 for full bleed.
        </p>
      )}
    </div>
  );
}
