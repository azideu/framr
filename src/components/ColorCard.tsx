import { COLOR_SWATCHES } from '../constants/framr';

interface ColorCardProps {
  borderColor: string;
  onChangeColor: (color: string) => void;
}

export function ColorCard({ borderColor, onChangeColor }: ColorCardProps) {
  const normalized = borderColor.toLowerCase();

  return (
    <div className="control-card">
      <div className="card-header">
        <h2>Frame Background Color</h2>
      </div>
      <div className="color-palette-presets">
        {COLOR_SWATCHES.map((swatch) => {
          const isActive = normalized === swatch.color.toLowerCase();
          return (
            <button
              key={swatch.color}
              type="button"
              className={`color-swatch-btn${isActive ? ' active' : ''}`}
              title={swatch.title}
              aria-label={swatch.title}
              aria-pressed={isActive}
              style={{ backgroundColor: swatch.color }}
              onClick={() => onChangeColor(swatch.color)}
            />
          );
        })}

        <div className="custom-color-picker-wrapper">
          <input
            type="color"
            id="custom-color-picker"
            value={borderColor}
            title="Choose custom color"
            aria-label="Choose custom frame color"
            onChange={(e) => onChangeColor(e.target.value)}
          />
          <span className="picker-icon">
            <i className="fa-solid fa-palette" aria-hidden="true"></i>
          </span>
        </div>
      </div>
    </div>
  );
}
