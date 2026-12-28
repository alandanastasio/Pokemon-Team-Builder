import { useMemo, useState } from 'react';
import { AlertTriangle, Plus, Search, ShieldCheck, Users } from 'lucide-react';
import type { ChampionsReferenceData, FormatData } from '../types/champions';
import type { Team } from '../types/team';
import { getSpriteUrl } from '../utils/pokemon';
import {
  computeTeammateSuggestions,
  type SuggestionSortMode,
} from '../utils/teammates';
import { MegaBadge } from './MegaIcon';
import { TypeBadge, TypeIcon } from './TypeBadge';

interface TeammateSuggestionsPanelProps {
  team: Team;
  reference: ChampionsReferenceData;
  formatData: FormatData | null;
  isFull: boolean;
  onAddPokemon: (pokemonId: string) => void;
}

const SORT_OPTIONS: Array<{ value: SuggestionSortMode; label: string }> = [
  { value: 'balanced', label: 'Recomendados' },
  { value: 'meta', label: 'Más usados juntos' },
  { value: 'synergy', label: 'Cubren debilidades' },
];

export function TeammateSuggestionsPanel({
  team,
  reference,
  formatData,
  isFull,
  onAddPokemon,
}: TeammateSuggestionsPanelProps) {
  const [sortMode, setSortMode] = useState<SuggestionSortMode>('balanced');
  const [searchQuery, setSearchQuery] = useState('');

  const suggestions = useMemo(
    () => computeTeammateSuggestions(team, reference, formatData, sortMode),
    [team, reference, formatData, sortMode]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      suggestions.filter(
        (s) =>
          !normalizedQuery ||
          s.name.toLowerCase().includes(normalizedQuery) ||
          s.pokemonId.toLowerCase().includes(normalizedQuery)
      ),
    [suggestions, normalizedQuery]
  );

  if (team.members.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/[0.12] bg-[#0F1420]/60 px-6 py-16 text-center text-sm text-slate-400">
        Agregá al menos 1 Pokémon al equipo para recibir sugerencias de compañeros.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#111624]/90 p-4 sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-indigo-300" />
              <h2 className="text-sm font-semibold text-white">
                Compañeros sugeridos
              </h2>
              <span className="rounded-full border border-white/[0.1] bg-white/[0.05] px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-300">
                {filtered.length}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Combina los emparejamientos reales de Battle Data con las debilidades actuales de tu equipo.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex flex-wrap rounded-xl border border-white/[0.08] bg-[#090B10] p-1">
            {SORT_OPTIONS.map((opt) => {
              const active = sortMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSortMode(opt.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-inset ring-indigo-400/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="relative sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtrar sugerencias..."
              className="w-full rounded-xl border border-white/[0.1] bg-[#090B10] py-1.5 pl-8 pr-2.5 text-xs text-white placeholder-slate-500 focus:border-indigo-400/60 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Suggestion Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#0F1420]/50 px-6 py-12 text-center text-sm text-slate-400">
          No se encontraron sugerencias con ese filtro.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {filtered.map((s) => {
            const dex = reference.pokedex[s.formId];
            return (
              <div
                key={s.pokemonId}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#111624]/90 p-4 transition-colors hover:border-indigo-400/35"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-white/[0.07] bg-gradient-to-b from-white/[0.05] to-transparent">
                      <img
                        src={getSpriteUrl(dex, s.formId)}
                        alt={s.name}
                        loading="lazy"
                        decoding="async"
                        className="h-14 w-14 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
                      />
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate text-sm font-semibold text-white">
                          {s.name}
                        </h3>
                        {s.rank != null ? (
                          <span className="rounded border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-slate-400">
                            #{s.rank}
                          </span>
                        ) : null}
                        {s.isLikelyMega ? <MegaBadge compact /> : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        {s.types.map((t) => (
                          <TypeBadge key={t} type={t} compact />
                        ))}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isFull}
                    onClick={() => onAddPokemon(s.pokemonId)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                      isFull
                        ? 'cursor-not-allowed border-white/[0.08] bg-white/[0.03] text-slate-500'
                        : 'border-indigo-400/35 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/30 hover:text-white'
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{isFull ? '6/6' : 'Agregar'}</span>
                  </button>
                </div>

                {/* Meta Pairings */}
                {s.pairedWith.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {s.pairedWith.map((p) => (
                      <span
                        key={p.memberId}
                        className="rounded-lg border border-indigo-400/25 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-200"
                      >
                        #{p.rank} con {p.memberName}
                      </span>
                    ))}
                  </div>
                ) : null}

                {/* Weaknesses covered */}
                {s.coversWeaknesses.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                      <ShieldCheck className="h-3 w-3" />
                      Cubre:
                    </span>
                    {s.coversWeaknesses.map((t) => {
                      const isImm = s.immunitiesToWeaknesses.includes(t);
                      return (
                        <span
                          key={t}
                          title={isImm ? `Inmune a ${t}` : `Resiste ${t}`}
                          className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${
                            isImm
                              ? 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200'
                              : 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
                          }`}
                        >
                          <TypeIcon type={t} className="h-3.5 w-3.5" />
                          <span>{isImm ? 'Inm.' : 'Res.'}</span>
                        </span>
                      );
                    })}
                  </div>
                ) : null}

                {/* Set Preview & Warnings */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px] text-slate-400">
                  <span className="truncate">
                    {[s.topItemName, s.topMoves.join(', ')].filter(Boolean).join(' · ') ||
                      'Sin datos de set'}
                  </span>
                  {s.addsExtraMega ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-medium text-amber-300">
                      <AlertTriangle className="h-3 w-3" />
                      2ª Mega
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
