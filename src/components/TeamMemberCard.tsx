import { AlertTriangle, Pencil, Trash2 } from 'lucide-react';
import type {
  BattleFormat,
  ChampionsReferenceData,
  FormatData,
} from '../types/champions';
import type { TeamMember } from '../types/team';
import {
  calculateLevel50Stats,
  formatCategoryShort,
  formatNatureEffect,
  getEffectiveForm,
  getSpriteUrl,
  getTypeHex,
  isLegalInFormat,
  SP_TOTAL_MAX,
  STAT_META,
  toId,
  totalSp,
} from '../utils/pokemon';
import { ItemIcon } from './ItemIcon';
import { MegaBadge } from './MegaIcon';
import { TypeBadge, TypeIcon } from './TypeBadge';

interface TeamMemberCardProps {
  member: TeamMember;
  format: BattleFormat;
  reference: ChampionsReferenceData;
  formatData: FormatData | null;
  onEdit: () => void;
  onRemove: () => void;
}

const MAX_STAT_BAR = 260;

export function TeamMemberCard({
  member,
  format,
  reference,
  formatData,
  onEdit,
  onRemove,
}: TeamMemberCardProps) {
  const { base, effective, isMegaActive } = getEffectiveForm(
    reference.pokedex,
    member.pokemonId,
    member.itemId
  );
  const isLegal = isLegalInFormat(base, format);

  const usage = formatData?.pokemon[member.pokemonId];
  const item = member.itemId ? reference.items[member.itemId] : undefined;
  const nature = member.natureId ? reference.natures[member.natureId] : null;

  const baseAbility = member.abilityId ? reference.abilities[member.abilityId] : undefined;
  const megaAbilityName = isMegaActive ? effective?.abilities['0'] : undefined;
  const megaAbilityId = megaAbilityName ? toId(megaAbilityName) : null;
  const megaAbility = megaAbilityId ? reference.abilities[megaAbilityId] : undefined;
  const abilityChangedByMega = Boolean(
    isMegaActive && megaAbility && baseAbility && megaAbility.id !== baseAbility.id
  );

  const finalStats = effective
    ? calculateLevel50Stats(effective.baseStats, member.sp, nature)
    : null;
  const usedSp = totalSp(member.sp);

  const moveSlots = [0, 1, 2, 3].map((idx) => {
    const moveId = member.moves[idx] ?? '';
    return moveId ? reference.moves[moveId] : undefined;
  });

  const displayName = effective?.name ?? base?.name ?? member.pokemonId;
  const displayTypes = effective?.types ?? base?.types ?? [];

  return (
    <article
      onClick={onEdit}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onEdit();
        }
      }}
      className="group flex cursor-pointer flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#111624]/90 p-4 shadow-sm transition-all duration-200 hover:border-indigo-400/35 hover:bg-[#141B2D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60 sm:p-5"
    >
      {/* Top: Sprite, Name, Types & Actions */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-white/[0.07] bg-gradient-to-b from-white/[0.05] to-transparent">
            <img
              src={getSpriteUrl(effective, member.pokemonId)}
              alt={displayName}
              className="h-16 w-16 object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.55)] transition-transform duration-200 group-hover:scale-105"
            />
          </div>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-lg font-semibold text-white">
                {displayName}
              </h3>
              {isMegaActive ? <MegaBadge /> : null}
              {usage?.rank != null ? (
                <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-slate-400">
                  #{usage.rank}
                </span>
              ) : null}
              {!isLegal ? (
                <span
                  title="No es legal en la regulación actual"
                  className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-200"
                >
                  <AlertTriangle className="h-2.5 w-2.5" />
                  No legal
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {displayTypes.map((t) => (
                <TypeBadge key={t} type={t} />
              ))}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            aria-label={`Editar ${displayName}`}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-slate-400 transition-colors hover:border-indigo-400/30 hover:bg-indigo-500/10 hover:text-indigo-200"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            aria-label={`Quitar ${displayName}`}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-slate-400 transition-colors hover:border-rose-500/25 hover:bg-rose-500/10 hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Item & Ability */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div
          className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-[#0B0F19]/70 px-3 py-2"
          title={item?.shortDesc || undefined}
        >
          <ItemIcon item={item} />
          <div className="min-w-0">
            <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-500">
              Objeto
            </span>
            <span className="block truncate text-sm font-medium text-slate-100">
              {item?.name ?? 'Sin objeto'}
            </span>
          </div>
        </div>

        <div
          className="flex items-center rounded-xl border border-white/[0.06] bg-[#0B0F19]/70 px-3 py-2"
          title={
            abilityChangedByMega
              ? megaAbility?.shortDesc
              : baseAbility?.shortDesc
          }
        >
          <div className="min-w-0">
            <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-500">
              Habilidad
            </span>
            <span className="block truncate text-sm font-medium text-slate-100">
              {abilityChangedByMega && baseAbility && megaAbility
                ? `${baseAbility.name} → ${megaAbility.name}`
                : (megaAbility?.name ?? baseAbility?.name ?? 'Sin habilidad')}
            </span>
          </div>
        </div>
      </div>

      {/* Moves */}
      <div>
        <span className="mb-1.5 block text-[10px] font-medium uppercase tracking-wider text-slate-500">
          Movimientos
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {moveSlots.map((move, idx) => {
            if (!move) {
              return (
                <div
                  key={idx}
                  className="flex items-center rounded-lg border border-dashed border-white/[0.08] bg-white/[0.01] px-2.5 py-2 text-xs text-slate-600"
                >
                  — Vacío —
                </div>
              );
            }
            return (
              <div
                key={idx}
                title={move.shortDesc || undefined}
                className="flex items-center justify-between gap-2 rounded-lg border-2 bg-[#0B0F19]/85 px-2 py-1.5"
                style={{ borderColor: getTypeHex(move.type) }}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <TypeIcon type={move.type} className="h-4 w-4" />
                  <span className="truncate text-xs font-medium text-slate-100">
                    {move.name}
                  </span>
                </div>
                <span className="shrink-0 text-[10px] tabular-nums text-slate-400">
                  {move.basePower > 0 ? move.basePower : formatCategoryShort(move.category)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Stats with SP & Nature (+ / -) */}
      <div className="rounded-xl border border-white/[0.06] bg-[#0B0F19]/60 p-3">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
              Stats Nv. 50
            </span>
            <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-slate-200">
              {nature ? `${nature.name} · ${formatNatureEffect(nature)}` : 'Neutra'}
            </span>
          </div>
          <span
            className={`text-[11px] font-semibold tabular-nums ${
              usedSp === SP_TOTAL_MAX ? 'text-emerald-300' : 'text-amber-300'
            }`}
          >
            {usedSp}/{SP_TOTAL_MAX} SP
          </span>
        </div>

        <div className="space-y-1.5">
          {STAT_META.map(({ key, shortLabel, barColor }) => {
            const spVal = member.sp[key];
            const statVal = finalStats ? finalStats[key] : 0;
            const isPlus = nature?.plus === key && nature.minus !== key;
            const isMinus = nature?.minus === key && nature.plus !== key;
            const pct = Math.min(100, Math.round((statVal / MAX_STAT_BAR) * 100));

            return (
              <div
                key={key}
                className="grid grid-cols-[54px_48px_1fr_36px] items-center gap-2 text-xs"
              >
                <div className="flex items-center gap-1">
                  <span
                    className={`font-medium ${
                      isPlus
                        ? 'text-emerald-300'
                        : isMinus
                        ? 'text-sky-300'
                        : 'text-slate-400'
                    }`}
                  >
                    {shortLabel}
                  </span>
                  {isPlus ? (
                    <span
                      className="inline-flex h-4 w-4 items-center justify-center rounded bg-emerald-500/20 text-[11px] font-bold leading-none text-emerald-300"
                      title="Aumentado por la naturaleza (+10%)"
                    >
                      +
                    </span>
                  ) : isMinus ? (
                    <span
                      className="inline-flex h-4 w-4 items-center justify-center rounded bg-sky-500/20 text-[11px] font-bold leading-none text-sky-300"
                      title="Reducido por la naturaleza (-10%)"
                    >
                      −
                    </span>
                  ) : null}
                </div>

                <span
                  className={`text-right text-[11px] tabular-nums ${
                    spVal > 0 ? 'font-semibold text-indigo-300' : 'text-slate-600'
                  }`}
                >
                  {spVal > 0 ? `${spVal} SP` : '0'}
                </span>

                <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${barColor}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <span className="text-right font-semibold tabular-nums text-white">
                  {statVal}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </article>
  );
}
