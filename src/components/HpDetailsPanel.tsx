import { useMemo, useState } from 'react';
import { CheckCircle2, Shield, Sparkles } from 'lucide-react';
import type { ChampionsReferenceData, FormatData } from '../types/champions';
import type { TeamMember } from '../types/team';
import { NatureCompareBar, type NatureCompareItem } from './NatureCompareBar';
import { getMyPopularNatures } from '../utils/natures';
import {
  clampSpUpdate,
  getEffectiveForm,
  SP_STAT_MAX,
  SP_TOTAL_MAX,
  toId,
  totalSp,
} from '../utils/pokemon';
import {
  analyzeHpMagicNumbers,
  optimizeBulk,
  type BulkMode,
} from '../utils/hp';

interface HpDetailsPanelProps {
  member: TeamMember;
  reference: ChampionsReferenceData;
  formatData?: FormatData | null;
  onChange: (updater: (prev: TeamMember) => TeamMember) => void;
}

const BULK_MODES: Array<{ value: BulkMode; label: string }> = [
  { value: 'mixed', label: 'Mixto (50/50)' },
  { value: 'physical', label: 'Físico (HP+Def)' },
  { value: 'special', label: 'Especial (HP+SpD)' },
];

export function HpDetailsPanel({
  member,
  reference,
  formatData = null,
  onChange,
}: HpDetailsPanelProps) {
  const [bulkMode, setBulkMode] = useState<BulkMode>('mixed');

  const { effective, isMegaActive } = getEffectiveForm(
    reference.pokedex,
    member.pokemonId,
    member.itemId
  );
  const effectiveAbilityId =
    isMegaActive && effective?.abilities['0']
      ? toId(effective.abilities['0'])
      : member.abilityId;
  const nature = member.natureId ? reference.natures[member.natureId] : null;
  const baseStats = effective?.baseStats ?? {
    hp: 0,
    atk: 0,
    def: 0,
    spa: 0,
    spd: 0,
    spe: 0,
  };

  const usedSp = totalSp(member.sp);
  const remainingSp = SP_TOTAL_MAX - usedSp;
  const maxAllowedHpSp = Math.min(SP_STAT_MAX, member.sp.hp + remainingSp);

  const magic = useMemo(
    () =>
      analyzeHpMagicNumbers({
        baseHp: baseStats.hp,
        currentSpHp: member.sp.hp,
        itemId: member.itemId,
        abilityId: effectiveAbilityId,
        moves: member.moves,
      }),
    [baseStats.hp, member.sp.hp, member.itemId, effectiveAbilityId, member.moves]
  );

  const bulk = useMemo(
    () =>
      optimizeBulk({
        baseStats,
        currentSp: member.sp,
        nature,
        itemId: member.itemId,
        mode: bulkMode,
      }),
    [baseStats, member.sp, nature, member.itemId, bulkMode]
  );

  const myNatureCandidates = useMemo(
    () => getMyPopularNatures(member.pokemonId, member.natureId, formatData, reference),
    [member.pokemonId, member.natureId, formatData, reference]
  );

  const bulkCompareItems: NatureCompareItem[] = useMemo(() => {
    if (!formatData || myNatureCandidates.length === 0) return [];
    const baseScore = bulk.current.score;
    return myNatureCandidates.map((candidate) => {
      const candBulk = optimizeBulk({
        baseStats,
        currentSp: member.sp,
        nature: candidate.nature,
        itemId: member.itemId,
        mode: bulkMode,
      }).current;
      const pctDelta =
        baseScore > 0 ? ((candBulk.score - baseScore) / baseScore) * 100 : 0;
      const roundedDelta = Math.round(pctDelta * 10) / 10;
      return {
        nature: candidate.nature,
        usage: candidate.usage,
        isCurrent: candidate.isCurrent,
        statText: `${candBulk.stats.def}/${candBulk.stats.spd} Def/SpD`,
        metricText:
          bulkMode === 'physical'
            ? 'Bulk fís.'
            : bulkMode === 'special'
            ? 'Bulk esp.'
            : 'Bulk mix.',
        deltaText:
          Math.abs(roundedDelta) >= 0.1
            ? `${roundedDelta > 0 ? '+' : ''}${roundedDelta.toFixed(1)}%`
            : null,
        deltaTone:
          roundedDelta >= 0.1
            ? 'positive'
            : roundedDelta <= -0.1
            ? 'negative'
            : 'neutral',
      };
    });
  }, [
    formatData,
    myNatureCandidates,
    bulk.current.score,
    baseStats,
    member.sp,
    member.itemId,
    bulkMode,
  ]);

  const setStatSp = (key: 'hp' | 'def' | 'spd', nextVal: number) => {
    onChange((prev) => ({
      ...prev,
      sp: clampSpUpdate(prev.sp, key, nextVal),
    }));
  };

  const applyOptimalBulk = () => {
    onChange((prev) => ({
      ...prev,
      sp: {
        ...prev.sp,
        hp: bulk.optimal.sp.hp,
        def: bulk.optimal.sp.def,
        spd: bulk.optimal.sp.spd,
      },
    }));
  };

  const matchedRules = magic.rules.filter((r) => r.matchesCurrent);

  const getScoreDeltaPct = (optVal: number, curVal: number): string => {
    if (curVal <= 0) return '0%';
    const pct = ((optVal - curVal) / curVal) * 100;
    if (Math.abs(pct) < 0.05) return '0%';
    return `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`;
  };

  return (
    <div className="space-y-5">
      {/* Summary & Live HP SP Control */}
      <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0B0F19]/80 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-500">
              PS totales (Nv. 50)
            </span>
            <div className="mt-0.5 flex items-baseline gap-2.5">
              <span className="text-3xl font-bold tabular-nums text-white">
                {magic.currentHp} PS
              </span>
              <span className="text-xs text-slate-400">
                Base {baseStats.hp} · +75 Nv. 50 · +{member.sp.hp} SP
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {magic.isOdd ? (
              <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                ✓ Impar
              </span>
            ) : (
              <span className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-slate-400">
                Par
              </span>
            )}
            {matchedRules.map((rule) => (
              <span
                key={rule.id}
                className="rounded-full border border-cyan-400/25 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-medium text-cyan-200"
              >
                ✓ {rule.formula}
              </span>
            ))}
            {bulk.itemDefenseNotes.map((note) => (
              <span
                key={note}
                className="rounded-full border border-indigo-400/25 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-medium text-indigo-200"
              >
                {note}
              </span>
            ))}
          </div>
        </div>

        {/* Inline HP SP Slider */}
        <div className="grid grid-cols-[72px_1fr_56px_auto] items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <span className="text-xs font-medium text-slate-300">HP SP</span>
          <input
            type="range"
            min={0}
            max={SP_STAT_MAX}
            step={1}
            value={member.sp.hp}
            aria-label="SP de HP en detalles"
            onChange={(e) => setStatSp('hp', Number(e.target.value))}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/10 accent-emerald-400"
          />
          <input
            type="number"
            min={0}
            max={SP_STAT_MAX}
            value={member.sp.hp}
            aria-label="Valor numérico SP de HP en detalles"
            onChange={(e) => setStatSp('hp', Number(e.target.value))}
            className="w-full rounded-lg border border-white/[0.1] bg-[#090B10] px-2 py-1 text-center text-xs tabular-nums text-white focus:border-emerald-400/60 focus:outline-none"
          />
          <span
            className={`text-[11px] font-semibold tabular-nums ${
              remainingSp === 0 ? 'text-emerald-300' : 'text-slate-400'
            }`}
          >
            {usedSp}/{SP_TOTAL_MAX}
          </span>
        </div>
      </div>

      {/* Magic Numbers Section */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Números mágicos de HP
          </h3>
          <span className="text-[11px] text-slate-500">
            Tocá cualquier valor para ajustar tus SP de HP
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {magic.rules.map((rule) => (
            <div
              key={rule.id}
              className={`flex flex-col gap-2.5 rounded-2xl border p-3.5 transition-colors ${
                rule.isHighlighted
                  ? 'border-emerald-400/35 bg-emerald-500/[0.06]'
                  : 'border-white/[0.07] bg-[#0B0F19]/65'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-white">
                      {rule.title}
                    </span>
                    <span className="rounded-md border border-white/[0.1] bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-200">
                      {rule.formula}
                    </span>
                    {rule.isHighlighted ? (
                      <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-emerald-300">
                        <Sparkles className="h-2.5 w-2.5" />
                        {rule.highlightReason ?? 'Tu set'}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {rule.description}
                  </p>
                </div>

                {rule.matchesCurrent ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    Óptimo
                  </span>
                ) : null}
              </div>

              <div className="text-xs font-medium text-slate-200">
                Actual: <span className="text-slate-300">{rule.currentEffect}</span>
              </div>

              {rule.points.length === 0 ? (
                <span className="text-[11px] text-slate-500">
                  No hay valores en el rango 0–32 SP para este Pokémon.
                </span>
              ) : (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {rule.points.map((pt) => {
                    const isCurrent = pt.sp === member.sp.hp;
                    const needsFree = Math.max(0, pt.sp - maxAllowedHpSp);
                    const disabled = !isCurrent && needsFree > 0;

                    return (
                      <button
                        key={pt.sp}
                        type="button"
                        disabled={disabled}
                        onClick={() => setStatSp('hp', pt.sp)}
                        title={
                          disabled
                            ? `Necesitás liberar ${needsFree} SP en otras stats`
                            : `Aplicar ${pt.sp} SP (${pt.hp} PS)`
                        }
                        className={`rounded-lg border px-2 py-1 text-[11px] font-medium tabular-nums transition-colors ${
                          isCurrent
                            ? 'border-emerald-400/60 bg-emerald-500/25 text-emerald-100'
                            : disabled
                            ? 'cursor-not-allowed border-white/[0.06] bg-white/[0.02] text-slate-600'
                            : 'border-white/[0.09] bg-white/[0.03] text-slate-300 hover:border-emerald-400/40 hover:bg-emerald-500/15 hover:text-emerald-200'
                        }`}
                      >
                        {pt.sp} SP · {pt.hp} PS
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Bulk Optimizer Section */}
      <section className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#0B0F19]/80 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-emerald-300" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Optimizador de Bulk (HP vs Def vs SpD)
            </h3>
          </div>

          <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#090B10] p-1">
            {BULK_MODES.map((opt) => {
              const active = bulkMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setBulkMode(opt.value)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-inset ring-emerald-400/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Inline Def & SpD SP sliders */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {(
            [
              { key: 'def', label: 'Def SP', accent: 'accent-amber-400', val: member.sp.def, stat: bulk.current.stats.def },
              { key: 'spd', label: 'SpD SP', accent: 'accent-indigo-400', val: member.sp.spd, stat: bulk.current.stats.spd },
            ] as const
          ).map((row) => (
            <div
              key={row.key}
              className="grid grid-cols-[54px_1fr_48px_36px] items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2"
            >
              <span className="text-xs font-medium text-slate-300">{row.label}</span>
              <input
                type="range"
                min={0}
                max={SP_STAT_MAX}
                step={1}
                value={row.val}
                aria-label={row.label}
                onChange={(e) => setStatSp(row.key, Number(e.target.value))}
                className={`h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/10 ${row.accent}`}
              />
              <input
                type="number"
                min={0}
                max={SP_STAT_MAX}
                value={row.val}
                aria-label={`Valor numérico ${row.label}`}
                onChange={(e) => setStatSp(row.key, Number(e.target.value))}
                className="w-full rounded-lg border border-white/[0.1] bg-[#090B10] px-1.5 py-0.5 text-center text-xs tabular-nums text-white focus:border-indigo-400/60 focus:outline-none"
              />
              <span className="text-right text-xs font-semibold tabular-nums text-slate-200">
                {row.stat}
              </span>
            </div>
          ))}
        </div>

        {/* Current vs Optimal comparison */}
        <NatureCompareBar
          items={bulkCompareItems}
          onSelectNature={(natureId) =>
            onChange((prev) => ({ ...prev, natureId }))
          }
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-white/[0.07] bg-[#090B10]/80 p-3">
            <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-500">
              Actual ({bulk.budget} SP defensivos)
            </span>
            <div className="mt-1.5 font-mono text-sm font-semibold text-white">
              {bulk.current.sp.hp} HP / {bulk.current.sp.def} Def / {bulk.current.sp.spd} SpD
            </div>
            <div className="mt-1 text-xs tabular-nums text-slate-400">
              Stats: {bulk.current.stats.hp} / {bulk.current.stats.def} / {bulk.current.stats.spd}
            </div>
          </div>

          <div
            className={`flex flex-col justify-between gap-2 rounded-xl border p-3 ${
              bulk.isAlreadyOptimal
                ? 'border-emerald-400/25 bg-emerald-500/[0.07]'
                : 'border-cyan-400/30 bg-cyan-500/[0.08]'
            }`}
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-medium uppercase tracking-wider text-slate-300">
                  Óptimo ({bulk.budget} SP)
                </span>
                {bulk.isAlreadyOptimal ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    Ya óptimo
                  </span>
                ) : (
                  <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-cyan-200">
                    +{bulk.gainPercent.toFixed(1)}% más aguante
                  </span>
                )}
              </div>

              <div className="mt-1.5 font-mono text-sm font-semibold text-white">
                {bulk.optimal.sp.hp} HP / {bulk.optimal.sp.def} Def / {bulk.optimal.sp.spd} SpD
              </div>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] tabular-nums text-slate-300">
                <span>
                  Stats: {bulk.optimal.stats.hp} / {bulk.optimal.stats.def} / {bulk.optimal.stats.spd}
                </span>
                {!bulk.isAlreadyOptimal ? (
                  <span className="text-slate-400">
                    (Fís {getScoreDeltaPct(bulk.optimal.physicalBulk, bulk.current.physicalBulk)} · Esp{' '}
                    {getScoreDeltaPct(bulk.optimal.specialBulk, bulk.current.specialBulk)})
                  </span>
                ) : null}
              </div>
            </div>

            {!bulk.isAlreadyOptimal ? (
              <button
                type="button"
                onClick={applyOptimalBulk}
                className="self-start rounded-lg border border-cyan-400/40 bg-cyan-500/20 px-3 py-1 text-xs font-medium text-cyan-100 transition-colors hover:bg-cyan-500/30 hover:text-white"
              >
                Aplicar reparto óptimo
              </button>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
