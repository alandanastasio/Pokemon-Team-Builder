import { RotateCcw, X } from 'lucide-react';
import type { NatureEntry, StatBlock, StatKey } from '../types/champions';
import type { TeamMember } from '../types/team';
import {
  clampSpUpdate,
  EMPTY_SP,
  formatNatureEffect,
  SP_STAT_MAX,
  SP_TOTAL_MAX,
  STAT_META,
  totalSp,
} from '../utils/pokemon';

interface SpQuickSidebarProps {
  member: TeamMember;
  effectiveStats: StatBlock | null;
  nature: NatureEntry | null;
  natures: Record<string, NatureEntry>;
  popularNatureIds?: string[];
  activeStatKey: StatKey;
  onSelectStatTab?: (key: StatKey) => void;
  onChange: (updater: (prev: TeamMember) => TeamMember) => void;
}

const SLIDER_ACCENT: Record<StatKey, string> = {
  hp: 'accent-emerald-400',
  atk: 'accent-orange-400',
  def: 'accent-amber-400',
  spa: 'accent-sky-400',
  spd: 'accent-indigo-400',
  spe: 'accent-pink-400',
};

const ACTIVE_RING: Record<StatKey, string> = {
  hp: 'border-emerald-400/45 bg-emerald-500/[0.08]',
  atk: 'border-orange-400/45 bg-orange-500/[0.08]',
  def: 'border-amber-400/45 bg-amber-500/[0.08]',
  spa: 'border-sky-400/45 bg-sky-500/[0.08]',
  spd: 'border-indigo-400/45 bg-indigo-500/[0.08]',
  spe: 'border-pink-400/45 bg-pink-500/[0.08]',
};

const HAS_DETAILS_TAB = new Set<StatKey>(['hp', 'atk', 'def', 'spa', 'spd', 'spe']);

export function SpQuickSidebar({
  member,
  effectiveStats,
  nature,
  natures,
  popularNatureIds = [],
  activeStatKey,
  onSelectStatTab,
  onChange,
}: SpQuickSidebarProps) {
  const usedSp = totalSp(member.sp);
  const remainingSp = SP_TOTAL_MAX - usedSp;

  const popularSet = new Set(popularNatureIds);
  const popularNatures = popularNatureIds
    .map((id) => natures[id])
    .filter((n): n is NatureEntry => Boolean(n));
  const otherNatures = Object.values(natures)
    .filter((n) => !popularSet.has(n.id))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <aside className="flex w-full flex-col gap-3 border-t border-white/[0.08] bg-[#0B0F19]/75 p-4 lg:w-[300px] lg:shrink-0 lg:overflow-y-auto lg:border-l lg:border-t-0">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            SP · 6 Stats
          </h3>
          <span
            className={`mt-0.5 inline-block text-[11px] font-semibold tabular-nums ${
              remainingSp === 0 ? 'text-emerald-300' : 'text-indigo-300'
            }`}
          >
            {usedSp}/{SP_TOTAL_MAX} · Restan {remainingSp}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onChange((prev) => ({ ...prev, sp: { ...EMPTY_SP } }))}
          title="Poner todos los SP en 0"
          className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Limpiar</span>
        </button>
      </div>

      {/* 6 Stat Controls */}
      <div className="space-y-2">
        {STAT_META.map(({ key, shortLabel }) => {
          const spVal = member.sp[key];
          const statVal = effectiveStats ? effectiveStats[key] : 0;
          const isActive = key === activeStatKey;
          const isPlus = nature?.plus === key && nature.minus !== key;
          const isMinus = nature?.minus === key && nature.plus !== key;
          const canJump = Boolean(onSelectStatTab && HAS_DETAILS_TAB.has(key));

          return (
            <div
              key={key}
              className={`rounded-xl border px-3 py-2 transition-colors ${
                isActive
                  ? ACTIVE_RING[key]
                  : 'border-white/[0.06] bg-white/[0.02] hover:border-white/[0.12]'
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1 text-xs">
                  {canJump ? (
                    <button
                      type="button"
                      onClick={() => onSelectStatTab?.(key)}
                      className={`font-semibold transition-colors hover:underline ${
                        isPlus
                          ? 'text-emerald-300'
                          : isMinus
                          ? 'text-sky-300'
                          : isActive
                          ? 'text-white'
                          : 'text-slate-200'
                      }`}
                    >
                      {shortLabel}
                    </button>
                  ) : (
                    <span
                      className={`font-semibold ${
                        isPlus
                          ? 'text-emerald-300'
                          : isMinus
                          ? 'text-sky-300'
                          : 'text-slate-300'
                      }`}
                    >
                      {shortLabel}
                    </span>
                  )}
                  {isPlus ? (
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-emerald-500/20 text-[10px] font-bold leading-none text-emerald-300">
                      +
                    </span>
                  ) : isMinus ? (
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-sky-500/20 text-[10px] font-bold leading-none text-sky-300">
                      −
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-1.5">
                  {spVal > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        onChange((prev) => ({
                          ...prev,
                          sp: clampSpUpdate(prev.sp, key, 0),
                        }))
                      }
                      title={`Liberar ${spVal} SP de ${shortLabel}`}
                      aria-label={`Poner ${shortLabel} SP en 0`}
                      className="flex h-4 w-4 items-center justify-center rounded text-slate-500 transition-colors hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  ) : null}
                  <span className="min-w-[28px] text-right text-xs font-bold tabular-nums text-white">
                    {statVal}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-[1fr_48px] items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={SP_STAT_MAX}
                  step={1}
                  value={spVal}
                  aria-label={`SP rápido de ${shortLabel}`}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onChange((prev) => ({
                      ...prev,
                      sp: clampSpUpdate(prev.sp, key, val),
                    }));
                  }}
                  className={`h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/10 ${SLIDER_ACCENT[key]}`}
                />
                <input
                  type="number"
                  min={0}
                  max={SP_STAT_MAX}
                  value={spVal}
                  aria-label={`Valor numérico SP rápido de ${shortLabel}`}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onChange((prev) => ({
                      ...prev,
                      sp: clampSpUpdate(prev.sp, key, val),
                    }));
                  }}
                  className="w-full rounded-lg border border-white/[0.1] bg-[#090B10] px-1.5 py-0.5 text-center text-[11px] tabular-nums text-white focus:border-indigo-400/60 focus:outline-none"
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Nature Switcher */}
      <div className="mt-1 border-t border-white/[0.07] pt-3">
        <label
          htmlFor="sidebar-nature"
          className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-slate-400"
        >
          Naturaleza
        </label>
        <select
          id="sidebar-nature"
          value={member.natureId ?? 'hardy'}
          onChange={(e) =>
            onChange((prev) => ({
              ...prev,
              natureId: e.target.value || 'hardy',
            }))
          }
          className="w-full rounded-xl border border-white/[0.1] bg-[#090B10] px-2.5 py-1.5 text-xs text-white focus:border-indigo-400/60 focus:outline-none"
        >
          {popularNatures.length > 0 ? (
            <optgroup label="Más usadas">
              {popularNatures.map((nat) => (
                <option key={nat.id} value={nat.id}>
                  {nat.name} ({formatNatureEffect(nat)})
                </option>
              ))}
            </optgroup>
          ) : null}
          <optgroup label="Todas">
            {otherNatures.map((nat) => (
              <option key={nat.id} value={nat.id}>
                {nat.name} ({formatNatureEffect(nat)})
              </option>
            ))}
          </optgroup>
        </select>
      </div>
    </aside>
  );
}
