import React, { useState } from 'react';
import { RotateCcw, Wallet } from 'lucide-react';
import { formatFcfa } from '../data/abidjanSeed';

interface PriceRangeSliderProps {
  min?: number;
  max?: number;
  step?: number;
  minValue: number;
  maxValue: number;
  onChange: (nextMin: number, nextMax: number) => void;
  label?: string;
  compact?: boolean;
  className?: string;
}

export const PriceRangeSlider: React.FC<PriceRangeSliderProps> = ({
  min = 0,
  max = 50000,
  step = 1000,
  minValue,
  maxValue,
  onChange,
  label = 'Tarif de base',
  compact = false,
  className = '',
}) => {
  const [activeThumb, setActiveThumb] = useState<'min' | 'max' | null>(null);

  const clampedMin = Math.max(min, Math.min(minValue, maxValue));
  const clampedMax = Math.min(max, Math.max(maxValue, clampedMin));
  const span = Math.max(1, max - min);

  const minPercent = ((clampedMin - min) / span) * 100;
  const maxPercent = ((clampedMax - min) / span) * 100;
  const isFiltered = clampedMin > min || clampedMax < max;

  const handleMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = Number(e.target.value);
    const nextMin = Math.min(raw, clampedMax - step);
    onChange(Math.max(min, nextMin), clampedMax);
  };

  const handleMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = Number(e.target.value);
    const nextMax = Math.max(raw, clampedMin + step);
    onChange(clampedMin, Math.min(max, nextMax));
  };

  const maxLabel = clampedMax >= max ? `${formatFcfa(max)}+` : formatFcfa(clampedMax);

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-700 dark:text-neutral-300 flex items-center gap-1.5 whitespace-nowrap">
          <Wallet className="w-3.5 h-3.5 text-[#9A6F09] dark:text-[#D4AF37] shrink-0" />
          {label}
        </span>
        <div className="flex items-center gap-1.5">
          <span
            className={`text-[11px] font-semibold tabular-nums whitespace-nowrap ${
              isFiltered
                ? 'text-[#9A6F09] dark:text-[#D4AF37]'
                : 'text-slate-700 dark:text-neutral-300'
            }`}
          >
            {formatFcfa(clampedMin)} – {maxLabel}
          </span>
          {isFiltered && (
            <button
              type="button"
              onClick={() => onChange(min, max)}
              title="Réinitialiser la plage de prix"
              aria-label="Réinitialiser la plage de prix"
              className="p-1 rounded-md bg-slate-200/80 hover:bg-slate-300/80 dark:bg-white/5 dark:hover:bg-white/15 text-slate-600 dark:text-neutral-400 hover:text-[#9A6F09] dark:hover:text-[#D4AF37] transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Track + Dual Range Inputs */}
      <div className="relative h-6 flex items-center select-none">
        <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-[#2A2A2A] border border-slate-300/70 dark:border-white/10 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#B8860B] via-[#D4AF37] to-[#E5BE4B] rounded-full transition-all duration-75"
            style={{
              marginLeft: `${minPercent}%`,
              width: `${Math.max(0, maxPercent - minPercent)}%`,
            }}
          />
        </div>

        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={clampedMin}
          onChange={handleMinChange}
          onPointerDown={() => setActiveThumb('min')}
          onFocus={() => setActiveThumb('min')}
          aria-label="Tarif de base minimum en FCFA"
          className="uc-dual-range absolute inset-0 w-full h-6"
          style={{ zIndex: activeThumb === 'min' || clampedMin > max * 0.85 ? 5 : 3 }}
        />

        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={clampedMax}
          onChange={handleMaxChange}
          onPointerDown={() => setActiveThumb('max')}
          onFocus={() => setActiveThumb('max')}
          aria-label="Tarif de base maximum en FCFA"
          className="uc-dual-range absolute inset-0 w-full h-6"
          style={{ zIndex: activeThumb === 'max' ? 5 : 4 }}
        />
      </div>

      {!compact && (
        <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-neutral-500 tabular-nums">
          <span>{formatFcfa(min)}</span>
          <span>{formatFcfa(Math.round((min + max) / 2))}</span>
          <span>{formatFcfa(max)}+</span>
        </div>
      )}
    </div>
  );
};
