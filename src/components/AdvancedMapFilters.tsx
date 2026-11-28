import React, { useMemo } from 'react';
import {
  Calendar,
  Clock,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { ProCategory, ProfessionalProfile } from '../types';
import { PriceRangeSlider } from './PriceRangeSlider';

export type AvailabilityFilterMode = 'all' | 'today_any' | 'specific_slot' | 'open_24h';

export interface MapAdvancedFiltersState {
  minPriceFcfa: number;
  maxPriceFcfa: number;
  selectedSpecialties: string[];
  availabilityMode: AvailabilityFilterMode;
  availabilityDate: string;
  availabilityTimeSlot: string;
}

export const STANDARD_TIME_SLOTS = ['08:00', '10:00', '14:00', '16:00', '18:00'];

export const PRICE_PRESETS: { id: string; label: string; min: number; max: number }[] = [
  { id: 'all', label: 'Tous tarifs', min: 0, max: 50000 },
  { id: 'u10', label: '≤ 10 000', min: 0, max: 10000 },
  { id: '10_15', label: '10k – 15k', min: 10000, max: 15000 },
  { id: '15_25', label: '15k – 25k', min: 15000, max: 25000 },
  { id: '25p', label: '25 000+', min: 25000, max: 50000 },
];

interface AdvancedMapFiltersProps {
  isOpen: boolean;
  onClose?: () => void;
  searchQuery: string;
  onSearchQueryChange: (val: string) => void;
  categoryFilter: 'all' | ProCategory;
  allProfessionals: ProfessionalProfile[];
  filters: MapAdvancedFiltersState;
  onChangeFilters: (next: MapAdvancedFiltersState) => void;
  onResetAll: () => void;
  matchedCount: number;
}

export const AdvancedMapFilters: React.FC<AdvancedMapFiltersProps> = ({
  isOpen,
  onClose,
  searchQuery,
  onSearchQueryChange,
  categoryFilter,
  allProfessionals,
  filters,
  onChangeFilters,
  onResetAll,
  matchedCount,
}) => {
  const availableSpecialties = useMemo(() => {
    const set = new Set<string>();
    allProfessionals
      .filter((p) => categoryFilter === 'all' || p.category === categoryFilter)
      .forEach((p) => {
        p.specialties.forEach((sp) => set.add(sp));
      });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [allProfessionals, categoryFilter]);

  const upcomingDays = useMemo(() => {
    const out: { dateStr: string; label: string }[] = [];
    const fmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      out.push({
        dateStr: iso,
        label: i === 0 ? `Aujourd’hui (${fmt.format(d)})` : fmt.format(d),
      });
    }
    return out;
  }, []);

  if (!isOpen) return null;

  const toggleSpecialty = (sp: string) => {
    const exists = filters.selectedSpecialties.includes(sp);
    const next = exists
      ? filters.selectedSpecialties.filter((item) => item !== sp)
      : [...filters.selectedSpecialties, sp];
    onChangeFilters({ ...filters, selectedSpecialties: next });
  };

  return (
    <aside
      aria-label="Volet de recherche avancée"
      className="rounded-2xl bg-white dark:bg-[#161616] border border-slate-200 dark:border-[#D4AF37]/30 p-4 md:p-5 space-y-5 shadow-lg dark:shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-white/10">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#D4AF37]/15 text-[#9A6F09] dark:text-[#D4AF37] flex items-center justify-center">
            <SlidersHorizontal className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
              Recherche avancée
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-neutral-400 tabular-nums">
              {matchedCount} professionnel{matchedCount > 1 ? 's' : ''} affiché{matchedCount > 1 ? 's' : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onResetAll}
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#232323] dark:hover:bg-[#2E2E2E] text-[11px] font-medium text-slate-700 dark:text-neutral-300 flex items-center gap-1 transition-colors"
            title="Réinitialiser tous les filtres"
          >
            <RotateCcw className="w-3 h-3 text-[#9A6F09] dark:text-[#D4AF37]" />
            Réinitialiser
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-lg bg-slate-100 dark:bg-[#232323] text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white"
              aria-label="Fermer le volet"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Keyword Search inside panel */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-700 dark:text-neutral-300 flex items-center gap-1.5">
          <Search className="w-3.5 h-3.5 text-[#9A6F09] dark:text-[#D4AF37]" />
          Mot-clé, commune ou service
        </label>
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Ex. Cocody, vaccination, chiot..."
            className="w-full min-h-[42px] pl-3.5 pr-9 rounded-xl bg-slate-50 dark:bg-[#232323] border border-slate-200 dark:border-white/10 focus:border-[#D4AF37] outline-none text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchQueryChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-white p-1"
              aria-label="Effacer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Plage de tarifs (FCFA) */}
      <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-white/10">
        <PriceRangeSlider
          min={0}
          max={50000}
          step={1000}
          minValue={filters.minPriceFcfa}
          maxValue={filters.maxPriceFcfa}
          onChange={(minPriceFcfa, maxPriceFcfa) =>
            onChangeFilters({
              ...filters,
              minPriceFcfa,
              maxPriceFcfa,
            })
          }
          label="Plage de tarifs (FCFA)"
        />

        <div className="flex flex-wrap gap-1.5">
          {PRICE_PRESETS.map((preset) => {
            const active =
              filters.minPriceFcfa === preset.min && filters.maxPriceFcfa === preset.max;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onChangeFilters({
                    ...filters,
                    minPriceFcfa: preset.min,
                    maxPriceFcfa: preset.max,
                  })
                }
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-all tabular-nums ${
                  active
                    ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0D0D0D]'
                    : 'bg-slate-100 dark:bg-[#232323] border-slate-200 dark:border-white/10 text-slate-700 dark:text-neutral-300 hover:border-slate-300 dark:hover:border-white/25'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Spécialités spécifiques */}
      <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-white/10">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-800 dark:text-neutral-200 flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-[#9A6F09] dark:text-[#D4AF37]" />
            Spécialités spécifiques
          </span>
          {filters.selectedSpecialties.length > 0 && (
            <button
              type="button"
              onClick={() => onChangeFilters({ ...filters, selectedSpecialties: [] })}
              className="text-[11px] text-[#9A6F09] dark:text-[#D4AF37] hover:underline font-medium"
            >
              Effacer ({filters.selectedSpecialties.length})
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
          {availableSpecialties.map((sp) => {
            const active = filters.selectedSpecialties.includes(sp);
            return (
              <button
                key={sp}
                type="button"
                onClick={() => toggleSpecialty(sp)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-all ${
                  active
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#785300] dark:text-[#F5DC82]'
                    : 'bg-slate-100 dark:bg-[#232323] border-slate-200 dark:border-white/10 text-slate-700 dark:text-neutral-300 hover:border-slate-300 dark:hover:border-white/25'
                }`}
              >
                {sp}
              </button>
            );
          })}
        </div>
      </div>

      {/* Disponibilité en temps réel */}
      <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-white/10">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-800 dark:text-neutral-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Disponibilité en temps réel
          </span>
          <span className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
            Synchronisé en direct
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {[
            { id: 'all', label: 'Toutes' },
            { id: 'today_any', label: 'Dispo aujourd’hui' },
            { id: 'specific_slot', label: 'Créneau précis' },
            { id: 'open_24h', label: 'Ouvert 24h/24' },
          ].map((opt) => {
            const active = filters.availabilityMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  onChangeFilters({
                    ...filters,
                    availabilityMode: opt.id as AvailabilityFilterMode,
                  })
                }
                className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-all ${
                  active
                    ? 'bg-emerald-50 dark:bg-emerald-500/20 border-emerald-500 dark:border-emerald-400 text-emerald-800 dark:text-emerald-300'
                    : 'bg-slate-100 dark:bg-[#232323] border-slate-200 dark:border-white/10 text-slate-700 dark:text-neutral-300 hover:border-slate-300 dark:hover:border-white/25'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {(filters.availabilityMode === 'today_any' ||
          filters.availabilityMode === 'specific_slot') && (
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#111111] border border-slate-200 dark:border-white/10 space-y-2.5">
            <div>
              <label className="text-[11px] text-slate-600 dark:text-neutral-400 flex items-center gap-1.5 mb-1">
                <Calendar className="w-3 h-3 text-[#9A6F09] dark:text-[#D4AF37]" />
                Date souhaitée
              </label>
              <select
                value={filters.availabilityDate}
                onChange={(e) =>
                  onChangeFilters({ ...filters, availabilityDate: e.target.value })
                }
                className="w-full min-h-[38px] px-2.5 rounded-lg bg-white dark:bg-[#232323] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white"
              >
                {upcomingDays.map((d) => (
                  <option key={d.dateStr} value={d.dateStr}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            {filters.availabilityMode === 'specific_slot' && (
              <div>
                <label className="text-[11px] text-slate-600 dark:text-neutral-400 flex items-center gap-1.5 mb-1.5">
                  <Clock className="w-3 h-3 text-[#9A6F09] dark:text-[#D4AF37]" />
                  Heure du créneau
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {STANDARD_TIME_SLOTS.map((slot) => {
                    const active = filters.availabilityTimeSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() =>
                          onChangeFilters({ ...filters, availabilityTimeSlot: slot })
                        }
                        className={`py-2 rounded-lg text-[11px] font-semibold tabular-nums border transition-all ${
                          active
                            ? 'bg-[#D4AF37] border-[#D4AF37] text-[#0D0D0D]'
                            : 'bg-white dark:bg-[#232323] border-slate-200 dark:border-white/10 text-slate-700 dark:text-neutral-300 hover:border-slate-300 dark:hover:border-white/30'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
