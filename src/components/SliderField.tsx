import { useId } from 'react';

interface SliderFieldProps {
  id?: string;
  label: string;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  size?: 'default' | 'small';
  wrapperClassName?: string;
  valueClassName?: string;
}

export function SliderField({
  id,
  label,
  valueText,
  min,
  max,
  step,
  value,
  onChange,
  size = 'default',
  wrapperClassName = 'slider-group',
  valueClassName = 'slider-value',
}: SliderFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className={wrapperClassName}>
      <div className="slider-label-row">
        <label htmlFor={inputId}>{label}</label>
        <span className={valueClassName}>{valueText}</span>
      </div>
      <input
        type="range"
        id={inputId}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={valueText}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={size === 'small' ? 'custom-slider-small' : 'custom-slider'}
      />
    </div>
  );
}
