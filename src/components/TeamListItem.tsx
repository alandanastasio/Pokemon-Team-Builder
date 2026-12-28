import { AlertTriangle, ChevronRight, Trash2 } from 'lucide-react';
import type { PokedexEntry } from '../types/champions';
import type { Team } from '../types/team';
import { getEffectiveForm, getSpriteUrl, isLegalInFormat } from '../utils/pokemon';

interface TeamListItemProps {
  team: Team;
  pokedex?: Record<string, PokedexEntry>;
  onOpen: (team: Team) => void;
  onDelete: (id: string) => void;
}

const SLOT_COUNT = 6;

function formatRelativeDate(iso: string): string {
  try {
    const date = new Date(iso);
    return new Intl.DateTimeFormat('es-AR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return '';
  }
}

export function TeamListItem({ team, pokedex, onOpen, onDelete }: TeamListItemProps) {
  const isDoubles = team.format === 'doubles';
  const slots = Array.from({ length: SLOT_COUNT }, (_, idx) => team.members[idx] ?? null);
  const illegalCount = pokedex
    ? team.members.filter((m) => !isLegalInFormat(pokedex[m.pokemonId], team.format)).length
    : 0;

  return (
    <li>
      <div
        role="button"
        tabIndex={0}
        onClick={() => onOpen(team)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen(team);
          }
        }}
        className="group flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#111624]/90 p-4 text-left shadow-sm transition-all duration-200 hover:border-indigo-400/35 hover:bg-[#151C2E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60 sm:flex-row sm:items-center sm:justify-between sm:p-5"
      >
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="truncate text-base font-semibold text-white">
              {team.name}
            </h2>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                isDoubles
                  ? 'border-cyan-400/25 bg-cyan-400/10 text-cyan-300'
                  : 'border-violet-400/25 bg-violet-400/10 text-violet-300'
              }`}
            >
              {isDoubles ? 'Dobles' : 'Individuales'}
            </span>
            {illegalCount > 0 ? (
              <span
                title="Este equipo tiene Pokémon que ya no son legales en la regulación actual"
                className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-200"
              >
                <AlertTriangle className="h-3 w-3" />
                {illegalCount} no legal
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {slots.map((member, idx) => {
              const effective =
                member && pokedex
                  ? getEffectiveForm(pokedex, member.pokemonId, member.itemId).effective
                  : undefined;

              return (
                <div
                  key={idx}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-dashed border-white/[0.12] bg-white/[0.02] transition-colors group-hover:border-white/[0.18]"
                  title={effective?.name ?? member?.pokemonId ?? `Slot ${idx + 1} vacío`}
                >
                  {member ? (
                    <img
                      src={getSpriteUrl(effective, member.pokemonId)}
                      alt={effective?.name ?? member.pokemonId}
                      className="h-9 w-9 object-contain"
                    />
                  ) : (
                    <span className="h-2.5 w-2.5 rounded-full border border-white/15 bg-white/[0.03]" />
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="tabular-nums">
              {team.members.length}/{SLOT_COUNT} Pokémon
            </span>
            <span className="text-slate-600">•</span>
            <span>Actualizado {formatRelativeDate(team.updatedAt)}</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-1.5 sm:pl-4">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(team.id);
            }}
            aria-label={`Eliminar equipo ${team.name}`}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-slate-400 transition-colors hover:border-rose-500/25 hover:bg-rose-500/10 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/50"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-indigo-300">
            <ChevronRight className="h-5 w-5" />
          </span>
        </div>
      </div>
    </li>
  );
}
