import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Users, X } from 'lucide-react';
import type {
  BattleFormat,
  FormatData,
  PokedexEntry,
} from '../types/champions';
import { ALL_TYPES, getSpriteUrl, TYPE_COLORS } from '../utils/pokemon';
import type { TeammateSuggestion } from '../utils/teammates';
import { TypeIcon } from './TypeBadge';

interface PokemonPickerModalProps {
  open: boolean;
  format: BattleFormat;
  formatData: FormatData | null;
  pokedex: Record<string, PokedexEntry>;
  existingIds: Set<string>;
  suggestions?: TeammateSuggestion[];
  onClose: () => void;
  onSelect: (pokemonId: string) => void;
}

export function PokemonPickerModal({
  open,
  format,
  formatData,
  pokedex,
  existingIds,
  suggestions = [],
  onClose,
  onSelect,
}: PokemonPickerModalProps) {
  const [query, setQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelectedType('ALL');
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const orderedEntries = useMemo(() => {
    if (!formatData) return [];
    const normalizedQuery = query.trim().toLowerCase();

    return formatData.rankings.filter((entry) => {
      if (selectedType !== 'ALL' && !entry.types.includes(selectedType)) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        entry.name.toLowerCase().includes(normalizedQuery) ||
        entry.id.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [formatData, query, selectedType]);

  if (!open) return null;

  const isDoubles = format === 'doubles';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pokemon-picker-title"
    >
      <div
        className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0F1420] shadow-2xl shadow-black/70"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-5 py-4 sm:px-6">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 id="pokemon-picker-title" className="text-lg font-semibold text-white">
                Agregar Pokémon
              </h2>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  isDoubles
                    ? 'border-cyan-400/25 bg-cyan-400/10 text-cyan-300'
                    : 'border-violet-400/25 bg-violet-400/10 text-violet-300'
                }`}
              >
                {isDoubles ? 'Dobles' : 'Individuales'} · Ordenado por uso
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {orderedEntries.length} Pokémon disponibles en el ranking competitivo actual.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector de Pokémon"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search & Type Filter */}
        <div className="flex flex-col gap-3 border-b border-white/[0.07] bg-[#0B0F19]/60 px-5 py-3.5 sm:flex-row sm:items-center sm:px-6">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar Pokémon por nombre..."
              className="w-full rounded-xl border border-white/[0.1] bg-[#090B10] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 transition-colors focus:border-indigo-400/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            aria-label="Filtrar por tipo"
            className="rounded-xl border border-white/[0.1] bg-[#090B10] px-3 py-2 text-sm text-slate-200 focus:border-indigo-400/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 sm:w-48"
          >
            <option value="ALL">Todos los tipos</option>
            {ALL_TYPES.map((t) => (
              <option key={t} value={t}>
                {TYPE_COLORS[t]?.label ?? t}
              </option>
            ))}
          </select>
        </div>

        {/* Usage-Ordered Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {!formatData ? (
            <div className="flex items-center justify-center py-16 text-sm text-slate-400">
              Cargando ranking de uso...
            </div>
          ) : orderedEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <p className="text-sm font-medium text-slate-300">
                No se encontraron Pokémon
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Probá con otro nombre o quitá el filtro de tipo.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {suggestions.length > 0 && !query.trim() && selectedType === 'ALL' ? (
                <section>
                  <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-300">
                    <Users className="h-3.5 w-3.5" />
                    <span>Sugeridos para tu equipo</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-6">
                    {suggestions.slice(0, 6).map((s) => {
                      const dex = pokedex[s.formId];
                      return (
                        <button
                          key={`sug-${s.pokemonId}`}
                          type="button"
                          onClick={() => {
                            onSelect(s.pokemonId);
                            onClose();
                          }}
                          className="group relative flex flex-col items-center rounded-xl border border-indigo-400/30 bg-indigo-500/[0.08] p-2.5 text-center transition-all hover:-translate-y-0.5 hover:border-indigo-400/60 hover:bg-indigo-500/[0.15]"
                        >
                          <img
                            src={getSpriteUrl(dex, s.formId)}
                            alt={s.name}
                            className="h-14 w-14 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)] transition-transform duration-200 group-hover:scale-105"
                          />
                          <span className="mt-1 w-full truncate text-xs font-medium text-white">
                            {s.name}
                          </span>
                          <div className="mt-1 flex items-center gap-1">
                            {s.types.map((t) => (
                              <TypeIcon key={t} type={t} className="h-3.5 w-3.5" />
                            ))}
                          </div>
                          {s.pairedWith[0] ? (
                            <span className="mt-1 w-full truncate text-[9px] text-indigo-200/80">
                              Con {s.pairedWith[0].memberName}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-5 mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Ranking completo por uso
                  </div>
                </section>
              ) : null}

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
              {orderedEntries.map((entry) => {
                const alreadyInTeam = existingIds.has(entry.id);
                const dex = pokedex[entry.id];
                const spriteUrl = getSpriteUrl(dex, entry.id);

                return (
                  <button
                    key={entry.id}
                    type="button"
                    disabled={alreadyInTeam}
                    onClick={() => {
                      onSelect(entry.id);
                      onClose();
                    }}
                    className={`group relative flex flex-col items-center rounded-xl border p-3 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60 ${
                      alreadyInTeam
                        ? 'cursor-not-allowed border-white/[0.05] bg-white/[0.01] opacity-45'
                        : 'border-white/[0.07] bg-[#111624]/90 hover:-translate-y-0.5 hover:border-indigo-400/45 hover:bg-[#161E33] hover:shadow-lg hover:shadow-indigo-500/10'
                    }`}
                  >
                    <span className="absolute left-2 top-1.5 text-[10px] font-semibold tabular-nums text-slate-500 group-hover:text-indigo-300">
                      {entry.rank !== null ? `#${entry.rank}` : '—'}
                    </span>

                    {alreadyInTeam ? (
                      <span className="absolute right-1.5 top-1.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-medium text-emerald-300">
                        En equipo
                      </span>
                    ) : null}

                    <img
                      src={spriteUrl}
                      alt={entry.name}
                      loading="lazy"
                      decoding="async"
                      className="mt-2 h-16 w-16 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)] transition-transform duration-200 group-hover:scale-105"
                    />

                    <span className="mt-1.5 w-full truncate text-xs font-medium text-slate-100">
                      {entry.name}
                    </span>

                    <div className="mt-1.5 flex items-center justify-center gap-1">
                      {entry.types.map((t) => (
                        <TypeIcon key={t} type={t} className="h-4 w-4" />
                      ))}
                    </div>
                  </button>
                );
              })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
