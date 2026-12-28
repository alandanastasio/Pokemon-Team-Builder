import { useEffect, useMemo, useState } from 'react';
import {
  Flame,
  Search,
  Swords,
} from 'lucide-react';
import { MegaBadge } from './MegaIcon';
import { NatureCompareBar, type NatureCompareItem } from './NatureCompareBar';
import { getMyPopularNatures } from '../utils/natures';
import type {
  BattleFormat,
  ChampionsReferenceData,
  FormatData,
  MoveEntry,
} from '../types/champions';
import type { TeamMember } from '../types/team';
import {
  clampSpUpdate,
  getEffectiveForm,
  getSpriteUrl,
  getTypeHex,
  SP_STAT_MAX,
  SP_TOTAL_MAX,
  toId,
  totalSp,
} from '../utils/pokemon';
import { TypeIcon } from './TypeBadge';
import {
  analyzeOffense,
  inferDefaultField,
  isGrounded,
  isSpreadMove,
  resolveEffectiveMoveType,
  TYPE_BOOST_ITEMS,
  type DefenderBulkMode,
  type OffenseBenchmark,
  type StatStage,
  type TerrainType,
  type WeatherType,
} from '../utils/damage';

interface OffenseDetailsPanelProps {
  statKey: 'atk' | 'spa';
  format: BattleFormat;
  member: TeamMember;
  reference: ChampionsReferenceData;
  formatData: FormatData | null;
  onChange: (updater: (prev: TeamMember) => TeamMember) => void;
}

const POOL_OPTIONS: Array<{ value: number | null; label: string }> = [
  { value: 30, label: 'Top 30' },
  { value: 50, label: 'Top 50' },
  { value: 100, label: 'Top 100' },
  { value: null, label: 'Todos' },
];

const BULK_OPTIONS: Array<{ value: DefenderBulkMode; label: string }> = [
  { value: 'meta', label: 'Meta (más usadas)' },
  { value: 'uninvested', label: 'Sin inversión' },
  { value: 'maxBulk', label: 'Máx. Bulk' },
];

const STAGES: StatStage[] = [-1, 0, 1, 2];

export function OffenseDetailsPanel({
  statKey,
  format,
  member,
  reference,
  formatData,
  onChange,
}: OffenseDetailsPanelProps) {
  const isAtk = statKey === 'atk';
  const targetCategory = isAtk ? 'Physical' : 'Special';

  const { effective, isMegaActive } = getEffectiveForm(
    reference.pokedex,
    member.pokemonId,
    member.itemId
  );
  const nature = member.natureId ? reference.natures[member.natureId] : null;
  const effectiveAbilityId =
    isMegaActive && effective?.abilities['0']
      ? toId(effective.abilities['0'])
      : member.abilityId ?? null;

  const defaultField = useMemo(
    () => inferDefaultField(effectiveAbilityId),
    [effectiveAbilityId]
  );

  // Move options for this category
  const { equippedMoves, otherMoves } = useMemo(() => {
    const equipped: MoveEntry[] = [];
    const seen = new Set<string>();
    for (const mvId of member.moves) {
      if (!mvId || seen.has(mvId)) continue;
      const mv = reference.moves[mvId];
      if (mv && mv.category === targetCategory && mv.basePower > 0) {
        seen.add(mv.id);
        equipped.push(mv);
      }
    }

    const usageMoves = formatData?.pokemon[member.pokemonId]?.moves ?? [];
    const learnsetIds = reference.learnsets[member.pokemonId]?.moves ?? [];
    const others: MoveEntry[] = [];
    for (const u of usageMoves) {
      if (seen.has(u.id)) continue;
      const mv = reference.moves[u.id];
      if (mv && mv.category === targetCategory && mv.basePower > 0) {
        seen.add(mv.id);
        others.push(mv);
      }
    }
    const extra: MoveEntry[] = [];
    for (const id of learnsetIds) {
      if (seen.has(id)) continue;
      const mv = reference.moves[id];
      if (mv && mv.category === targetCategory && mv.basePower > 0) {
        seen.add(mv.id);
        extra.push(mv);
      }
    }
    extra.sort((a, b) => b.basePower - a.basePower || a.name.localeCompare(b.name));
    return { equippedMoves: equipped, otherMoves: [...others, ...extra] };
  }, [formatData, member.moves, member.pokemonId, reference.learnsets, reference.moves, targetCategory]);

  const initialMoveId = equippedMoves[0]?.id ?? otherMoves[0]?.id ?? '';
  const [selectedMoveId, setSelectedMoveId] = useState<string>(initialMoveId);
  const [weather, setWeather] = useState<WeatherType>(defaultField.weather);
  const [terrain, setTerrain] = useState<TerrainType>(defaultField.terrain);
  const [attackerStage, setAttackerStage] = useState<StatStage>(0);
  const [isSpread, setIsSpread] = useState<boolean>(
    format === 'doubles' &&
      Boolean(initialMoveId && reference.moves[initialMoveId] && isSpreadMove(reference.moves[initialMoveId]))
  );
  const [helpingHand, setHelpingHand] = useState<boolean>(false);
  const [attackerBurned, setAttackerBurned] = useState<boolean>(false);
  const [defenderScreen, setDefenderScreen] = useState<boolean>(false);
  const [includeDefItems, setIncludeDefItems] = useState<boolean>(true);
  const [defenderBulkMode, setDefenderBulkMode] = useState<DefenderBulkMode>('meta');
  const [topN, setTopN] = useState<number | null>(50);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const selectedMove = selectedMoveId ? reference.moves[selectedMoveId] : undefined;
  const attackerGrounded = isGrounded(effective?.types ?? [], effectiveAbilityId);

  useEffect(() => {
    if (!selectedMove) return;
    setIsSpread(
      format === 'doubles' &&
        (isSpreadMove(selectedMove) ||
          (selectedMove.id === 'expandingforce' &&
            attackerGrounded &&
            terrain === 'psychic'))
    );
  }, [selectedMove?.id, format, attackerGrounded, terrain]);

  const usedSp = totalSp(member.sp);
  const remainingSp = SP_TOTAL_MAX - usedSp;
  const currentSp = member.sp[statKey];
  const maxAllowedSp = Math.min(SP_STAT_MAX, currentSp + remainingSp);

  const myNatureCandidates = useMemo(
    () => getMyPopularNatures(member.pokemonId, member.natureId, formatData, reference),
    [member.pokemonId, member.natureId, formatData, reference]
  );

  const analysis = useMemo(() => {
    if (!effective || !formatData || !selectedMove) return null;
    return analyzeOffense({
      statKey,
      myPokemonId: member.pokemonId,
      myEffectiveDex: effective,
      myNature: nature,
      myCurrentSp: currentSp,
      myOtherDefSp: member.sp.def,
      myItemId: member.itemId ?? null,
      myAbilityId: effectiveAbilityId,
      move: selectedMove,
      conditions: {
        format,
        weather,
        terrain,
        attackerStage,
        isSpread,
        helpingHand,
        attackerBurned,
        defenderScreen,
      },
      defenderBulkMode,
      includeDefItems,
      topN,
      reference,
      formatData,
      myNatureCandidates,
    });
  }, [
    effective,
    formatData,
    selectedMove,
    statKey,
    member.pokemonId,
    nature,
    currentSp,
    member.sp.def,
    member.itemId,
    effectiveAbilityId,
    format,
    weather,
    terrain,
    attackerStage,
    isSpread,
    helpingHand,
    attackerBurned,
    defenderScreen,
    defenderBulkMode,
    includeDefItems,
    topN,
    reference,
    myNatureCandidates,
  ]);

  const offenseCompareItems: NatureCompareItem[] = useMemo(() => {
    if (!analysis) return [];
    const label = isAtk ? 'Atk' : 'SpA';
    return analysis.natureComparisons.map((c) => {
      const deltaPrimary = c.deltaOhko !== 0 ? c.deltaOhko : c.delta2hko;
      const deltaText =
        c.deltaOhko !== 0
          ? `${c.deltaOhko > 0 ? '+' : ''}${c.deltaOhko} OHKO`
          : c.delta2hko !== 0
          ? `${c.delta2hko > 0 ? '+' : ''}${c.delta2hko} 2HKO`
          : null;
      return {
        nature: c.candidate.nature,
        usage: c.candidate.usage,
        isCurrent: c.candidate.isCurrent,
        statText: `${c.statValue} ${label}`,
        metricText: `${c.ohkoCount} OHKO · ${c.twoHkoOrBetterCount} 2HKO`,
        deltaText,
        deltaTone:
          deltaPrimary > 0
            ? 'positive'
            : deltaPrimary < 0
            ? 'negative'
            : 'neutral',
      };
    });
  }, [analysis, isAtk]);

  const setOffenseSp = (nextVal: number) => {
    onChange((prev) => ({
      ...prev,
      sp: clampSpUpdate(prev.sp, statKey, nextVal),
    }));
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const matchesQuery = (b: OffenseBenchmark) =>
    !normalizedQuery ||
    b.name.toLowerCase().includes(normalizedQuery) ||
    b.pokemonId.toLowerCase().includes(normalizedQuery);

  const ohkoFiltered = (analysis?.ohko ?? []).filter(matchesQuery);
  const rollFiltered = (analysis?.ohkoRoll ?? []).filter(matchesQuery);
  const twoHkoFiltered = (analysis?.twoHko ?? []).filter(matchesQuery);
  const otherFiltered = (analysis?.other ?? []).filter(matchesQuery);

  const itemBoostNote = useMemo(() => {
    if (!member.itemId) return null;
    if (isAtk && member.itemId === 'choiceband') return 'Choice Band (×1.5)';
    if (!isAtk && member.itemId === 'choicespecs') return 'Choice Specs (×1.5)';
    if (member.itemId === 'lifeorb') return 'Life Orb (×1.3)';
    if (member.itemId === 'expertbelt') return 'Expert Belt (×1.2 SE)';
    if (member.itemId in TYPE_BOOST_ITEMS) return `${reference.items[member.itemId]?.name ?? member.itemId} (×1.2)`;
    return null;
  }, [isAtk, member.itemId, reference.items]);

  const renderTargetButton = (targetSp: number, label: string, tone: 'emerald' | 'cyan' | 'indigo') => {
    const needsFree = Math.max(0, targetSp - maxAllowedSp);
    const disabled = needsFree > 0;
    const toneClass =
      tone === 'emerald'
        ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
        : tone === 'cyan'
        ? 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
        : 'border-indigo-400/35 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25';

    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOffenseSp(targetSp)}
        title={
          disabled
            ? `Necesitás liberar ${needsFree} SP en otras stats para llegar a ${targetSp} SP`
            : `Ajustar SP de ${isAtk ? 'Atk' : 'SpA'} a ${targetSp}`
        }
        className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
          disabled
            ? 'cursor-not-allowed border-white/[0.08] bg-white/[0.03] text-slate-500'
            : toneClass
        }`}
      >
        {disabled ? `Liberá ${needsFree} SP` : label}
      </button>
    );
  };

  const renderEffectivenessBadge = (eff: number) => {
    if (eff === 0) {
      return (
        <span className="rounded bg-slate-700/60 px-1.5 py-0.5 text-[9px] font-semibold text-slate-300">
          Inmune
        </span>
      );
    }
    if (eff >= 4) {
      return (
        <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-200">
          ×4
        </span>
      );
    }
    if (eff >= 2) {
      return (
        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300">
          ×2
        </span>
      );
    }
    if (eff < 1) {
      return (
        <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-rose-300">
          ×{eff}
        </span>
      );
    }
    return null;
  };

  const renderBenchmarkRow = (b: OffenseBenchmark) => {
    const dex = reference.pokedex[b.formId];
    const d = b.damage;
    const isImmune = d.tier === 'immune';
    const targetSpBtn =
      d.tier === 'ohko-roll'
        ? b.minSpForOhko !== null
          ? { sp: b.minSpForOhko, text: `OHKO: ${b.minSpForOhko} SP` }
          : null
        : d.tier === '2hko'
        ? b.minSpForOhko !== null
          ? { sp: b.minSpForOhko, text: `OHKO: ${b.minSpForOhko} SP` }
          : null
        : d.tier !== 'ohko' && !isImmune
        ? b.minSpForOhko !== null
          ? { sp: b.minSpForOhko, text: `OHKO: ${b.minSpForOhko} SP` }
          : b.minSpFor2hko !== null
          ? { sp: b.minSpFor2hko, text: `2HKO: ${b.minSpFor2hko} SP` }
          : null
        : null;

    const canApply = targetSpBtn !== null && targetSpBtn.sp <= maxAllowedSp;

    return (
      <div
        key={b.key}
        className="flex items-center justify-between gap-2.5 rounded-xl border border-white/[0.06] bg-[#0B0F19]/65 px-2.5 py-2 transition-colors hover:border-white/[0.14]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src={getSpriteUrl(dex, b.formId)}
            alt={b.name}
            loading="lazy"
            decoding="async"
            className="h-9 w-9 shrink-0 object-contain"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-xs font-medium text-slate-100">
                {b.name}
              </span>
              {b.rank != null ? (
                <span className="text-[10px] tabular-nums text-slate-500">
                  #{b.rank}
                </span>
              ) : null}
              {b.isMega ? <MegaBadge compact /> : null}
              {b.defenderItemName ? (
                <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[9px] font-medium text-indigo-300">
                  {b.defenderItemName}
                </span>
              ) : null}
              {renderEffectivenessBadge(d.effectiveness)}
            </div>
            <div className="mt-0.5 truncate text-[10px] text-slate-500">
              {b.defenderHp} PS · {b.defenderDefLabel}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-0.5">
          <span
            className={`text-xs font-semibold tabular-nums ${
              d.tier === 'ohko'
                ? 'text-emerald-300'
                : d.tier === 'ohko-roll'
                ? 'text-amber-300'
                : d.tier === '2hko'
                ? 'text-sky-300'
                : 'text-slate-300'
            }`}
          >
            {isImmune
              ? '0%'
              : `${d.minPct.toFixed(1)}%–${d.maxPct.toFixed(1)}%`}
          </span>

          {d.tier === 'ohko' ? (
            <span className="text-[10px] tabular-nums text-slate-500">
              {b.minSpForOhko !== null ? `desde ${b.minSpForOhko} SP` : ''}
            </span>
          ) : d.tier === 'ohko-roll' ? (
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] tabular-nums text-amber-300/90">
                {d.ohkoChance.toFixed(0)}% KO
              </span>
              {targetSpBtn ? (
                <button
                  type="button"
                  disabled={!canApply}
                  onClick={() => setOffenseSp(targetSpBtn.sp)}
                  title={
                    canApply
                      ? `Subir a ${targetSpBtn.sp} SP`
                      : `Liberá ${targetSpBtn.sp - maxAllowedSp} SP en otras stats`
                  }
                  className={`rounded px-1.5 py-0.5 text-[10px] font-medium tabular-nums transition-colors ${
                    canApply
                      ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/30 hover:text-white'
                      : 'cursor-not-allowed bg-white/[0.04] text-slate-500'
                  }`}
                >
                  {targetSpBtn.text}
                </button>
              ) : null}
            </div>
          ) : targetSpBtn ? (
            <button
              type="button"
              disabled={!canApply}
              onClick={() => setOffenseSp(targetSpBtn.sp)}
              title={
                canApply
                  ? `Subir a ${targetSpBtn.sp} SP`
                  : `Liberá ${targetSpBtn.sp - maxAllowedSp} SP en otras stats`
              }
              className={`rounded px-1.5 py-0.5 text-[10px] font-medium tabular-nums transition-colors ${
                canApply
                  ? 'bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/30 hover:text-white'
                  : 'cursor-not-allowed bg-white/[0.04] text-slate-500'
              }`}
            >
              {targetSpBtn.text}
            </button>
          ) : null}
        </div>
      </div>
    );
  };

  if (!formatData) {
    return (
      <div className="flex items-center justify-center py-16 text-sm text-slate-400">
        Cargando ranking de uso para calcular daño...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary, Move Picker & Slider */}
      <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0B0F19]/80 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-500">
              {isAtk ? 'Ataque físico (Nv. 50)' : 'Ataque especial (Nv. 50)'}
            </span>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-2.5">
              <span className="text-3xl font-bold tabular-nums text-white">
                {analysis?.statValue ?? 0} {isAtk ? 'Atk' : 'SpA'}
              </span>
              <span className="text-xs text-slate-400">
                Base {effective?.baseStats[statKey] ?? 0}
                {itemBoostNote ? ` · ${itemBoostNote}` : ''}
              </span>
            </div>
          </div>

          {analysis ? (
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
              <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 tabular-nums text-emerald-300">
                OHKO {analysis.ohko.length}
              </span>
              {analysis.ohkoRoll.length > 0 ? (
                <span className="rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-1 tabular-nums text-amber-300">
                  Roll {analysis.ohkoRoll.length}
                </span>
              ) : null}
              <span className="rounded-full border border-sky-400/25 bg-sky-500/10 px-2.5 py-1 tabular-nums text-sky-300">
                2HKO {analysis.twoHko.length}
              </span>
              <span className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 tabular-nums text-slate-300">
                3HKO+ {analysis.other.length}
              </span>
            </div>
          ) : null}
        </div>

        <NatureCompareBar
          items={offenseCompareItems}
          onSelectNature={(natureId) =>
            onChange((prev) => ({ ...prev, natureId }))
          }
        />

        {/* Move selector */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {equippedMoves.map((mv) => {
              const active = mv.id === selectedMoveId;
              const effType = resolveEffectiveMoveType(
                mv,
                effectiveAbilityId,
                weather,
                terrain,
                attackerGrounded
              ).type;
              return (
                <button
                  key={mv.id}
                  type="button"
                  onClick={() => setSelectedMoveId(mv.id)}
                  style={{ borderColor: getTypeHex(effType) }}
                  className={`inline-flex items-center gap-2 rounded-xl border-2 px-3 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? 'bg-white/[0.12] text-white shadow-sm'
                      : 'bg-[#090B10] text-slate-300 opacity-75 hover:opacity-100'
                  }`}
                >
                  <TypeIcon type={effType} className="h-4 w-4" />
                  <span>{mv.name}</span>
                  <span className="text-[10px] tabular-nums text-slate-400">
                    {mv.basePower} BP
                  </span>
                </button>
              );
            })}

            <select
              value={selectedMoveId}
              aria-label="Elegir movimiento a probar"
              onChange={(e) => setSelectedMoveId(e.target.value)}
              className="rounded-xl border border-white/[0.1] bg-[#090B10] px-2.5 py-1.5 text-xs text-slate-200 focus:border-indigo-400/60 focus:outline-none sm:max-w-[240px]"
            >
              {equippedMoves.length > 0 ? (
                <optgroup label="Equipados">
                  {equippedMoves.map((mv) => (
                    <option key={mv.id} value={mv.id}>
                      {mv.name} [{mv.type} · {mv.basePower} BP]
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {otherMoves.length > 0 ? (
                <optgroup label="Otros aprendibles">
                  {otherMoves.map((mv) => (
                    <option key={mv.id} value={mv.id}>
                      {mv.name} [{mv.type} · {mv.basePower} BP]
                    </option>
                  ))}
                </optgroup>
              ) : null}
            </select>
          </div>
        </div>

        {/* Inline SP Slider */}
        <div className="grid grid-cols-[72px_1fr_56px_auto] items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <span className="text-xs font-medium text-slate-300">
            {isAtk ? 'Atk SP' : 'SpA SP'}
          </span>
          <input
            type="range"
            min={0}
            max={SP_STAT_MAX}
            step={1}
            value={currentSp}
            aria-label={`SP de ${isAtk ? 'Ataque' : 'Ataque Especial'} en detalles`}
            onChange={(e) => setOffenseSp(Number(e.target.value))}
            className={`h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/10 ${
              isAtk ? 'accent-orange-400' : 'accent-sky-400'
            }`}
          />
          <input
            type="number"
            min={0}
            max={SP_STAT_MAX}
            value={currentSp}
            aria-label={`Valor numérico SP de ${isAtk ? 'Ataque' : 'Ataque Especial'}`}
            onChange={(e) => setOffenseSp(Number(e.target.value))}
            className="w-full rounded-lg border border-white/[0.1] bg-[#090B10] px-2 py-1 text-center text-xs tabular-nums text-white focus:border-indigo-400/60 focus:outline-none"
          />
          <span
            className={`text-[11px] font-semibold tabular-nums ${
              remainingSp === 0 ? 'text-emerald-300' : 'text-slate-400'
            }`}
          >
            {usedSp}/{SP_TOTAL_MAX}
          </span>
        </div>

        {/* Combat Conditions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#090B10] p-0.5">
            {STAGES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setAttackerStage(st)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium tabular-nums transition-colors ${
                  attackerStage === st
                    ? isAtk
                      ? 'bg-orange-500/25 text-orange-200'
                      : 'bg-sky-500/25 text-sky-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {st > 0 ? `+${st}` : st}
              </button>
            ))}
          </div>

          {format === 'doubles' &&
          selectedMove &&
          (isSpreadMove(selectedMove) ||
            (selectedMove.id === 'expandingforce' &&
              attackerGrounded &&
              terrain === 'psychic')) ? (
            <button
              type="button"
              onClick={() => setIsSpread((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                isSpread
                  ? 'border-amber-400/40 bg-amber-500/20 text-amber-200'
                  : 'border-white/[0.09] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
              }`}
            >
              Área ×0.75
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setHelpingHand((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              helpingHand
                ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                : 'border-white/[0.09] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
            }`}
          >
            Helping Hand
          </button>

          <button
            type="button"
            onClick={() => setDefenderScreen((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              defenderScreen
                ? 'border-rose-400/40 bg-rose-500/20 text-rose-200'
                : 'border-white/[0.09] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
            }`}
          >
            {isAtk ? 'Reflect rival' : 'Light Screen rival'}
          </button>

          {isAtk ? (
            <button
              type="button"
              onClick={() => setAttackerBurned((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                attackerBurned
                  ? 'border-red-400/40 bg-red-500/20 text-red-200'
                  : 'border-white/[0.09] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
              }`}
            >
              Quemado
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setIncludeDefItems((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              includeDefItems
                ? 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200'
                : 'border-white/[0.09] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
            }`}
          >
            Objetos def. rivales
          </button>

          <select
            value={weather}
            aria-label="Clima"
            onChange={(e) => setWeather(e.target.value as WeatherType)}
            className="rounded-lg border border-white/[0.1] bg-[#090B10] px-2 py-1 text-[11px] text-slate-200 focus:border-indigo-400/60 focus:outline-none"
          >
            <option value="none">Sin clima</option>
            <option value="sun">Sol</option>
            <option value="rain">Lluvia</option>
            <option value="snow">Nieve</option>
            <option value="sand">Arena</option>
          </select>

          <select
            value={terrain}
            aria-label="Terreno"
            onChange={(e) => setTerrain(e.target.value as TerrainType)}
            className="rounded-lg border border-white/[0.1] bg-[#090B10] px-2 py-1 text-[11px] text-slate-200 focus:border-indigo-400/60 focus:outline-none"
          >
            <option value="none">Sin campo</option>
            <option value="grassy">Campo Hierba</option>
            <option value="electric">Campo Eléctrico</option>
            <option value="psychic">Campo Psíquico</option>
          </select>
        </div>
      </div>

      {/* No move available fallback */}
      {!selectedMove || !analysis ? (
        <div className="rounded-xl border border-dashed border-white/[0.12] px-4 py-12 text-center text-sm text-slate-400">
          {isAtk ? (
            <Swords className="mx-auto mb-2 h-6 w-6 text-slate-500" />
          ) : (
            <Flame className="mx-auto mb-2 h-6 w-6 text-slate-500" />
          )}
          No hay movimientos {isAtk ? 'físicos' : 'especiales'} disponibles para este Pokémon.
        </div>
      ) : (
        <>
          {/* Advisor Banners */}
          <div className="space-y-2">
            {analysis.minSpForCurrentTier < currentSp ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/[0.08] px-3.5 py-2.5 text-xs text-emerald-100">
                <span>
                  <strong>Ahorro disponible:</strong> con{' '}
                  <strong className="tabular-nums">{analysis.minSpForCurrentTier} SP</strong>{' '}
                  (ahorrás{' '}
                  <strong className="tabular-nums">
                    {currentSp - analysis.minSpForCurrentTier} SP
                  </strong>
                  ) mantenés los mismos{' '}
                  <strong className="tabular-nums">{analysis.guaranteedOhkoCount} OHKO</strong> y{' '}
                  <strong className="tabular-nums">
                    {analysis.guaranteed2hkoOrBetterCount} 2HKO
                  </strong>{' '}
                  garantizados.
                </span>
                {renderTargetButton(
                  analysis.minSpForCurrentTier,
                  `Bajar a ${analysis.minSpForCurrentTier} SP`,
                  'emerald'
                )}
              </div>
            ) : null}

            {analysis.minSpForMaxReachable < SP_STAT_MAX &&
            analysis.minSpForMaxReachable !== currentSp ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-400/25 bg-cyan-500/[0.08] px-3.5 py-2.5 text-xs text-cyan-100">
                <span>
                  <strong>Máximo útil:</strong> no hace falta 32 SP — con{' '}
                  <strong className="tabular-nums">{analysis.minSpForMaxReachable} SP</strong>{' '}
                  ya alcanzás el máximo de{' '}
                  <strong className="tabular-nums">{analysis.maxReachableOhkoCount} OHKO</strong> y{' '}
                  <strong className="tabular-nums">
                    {analysis.maxReachable2hkoOrBetterCount} 2HKO
                  </strong>
                  .
                </span>
                {renderTargetButton(
                  analysis.minSpForMaxReachable,
                  `Aplicar ${analysis.minSpForMaxReachable} SP`,
                  'cyan'
                )}
              </div>
            ) : null}

            {analysis.nextBreakpoint ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-400/25 bg-indigo-500/[0.08] px-3.5 py-2.5 text-xs text-indigo-100">
                <span>
                  <strong>Siguiente corte:</strong> con{' '}
                  <strong className="tabular-nums">{analysis.nextBreakpoint.sp} SP</strong> (+
                  {analysis.nextBreakpoint.sp - currentSp}) garantizás{' '}
                  <strong>{analysis.nextBreakpoint.kind.toUpperCase()}</strong> contra{' '}
                  <strong>
                    {analysis.nextBreakpoint.newlyReached
                      .slice(0, 3)
                      .map((b) => b.name)
                      .join(', ')}
                    {analysis.nextBreakpoint.newlyReached.length > 3
                      ? ` +${analysis.nextBreakpoint.newlyReached.length - 3}`
                      : ''}
                  </strong>
                  .
                </span>
                {renderTargetButton(
                  analysis.nextBreakpoint.sp,
                  `Ir a ${analysis.nextBreakpoint.sp} SP`,
                  'indigo'
                )}
              </div>
            ) : null}
          </div>

          {/* Filter bar */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#090B10] p-1">
              {BULK_OPTIONS.map((opt) => {
                const active = defenderBulkMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDefenderBulkMode(opt.value)}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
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

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-44">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrar rival..."
                  className="w-full rounded-xl border border-white/[0.1] bg-[#090B10] py-1.5 pl-8 pr-2.5 text-xs text-white placeholder-slate-500 focus:border-indigo-400/60 focus:outline-none"
                />
              </div>

              <select
                value={topN === null ? 'ALL' : String(topN)}
                onChange={(e) =>
                  setTopN(e.target.value === 'ALL' ? null : Number(e.target.value))
                }
                aria-label="Rango del ranking"
                className="rounded-xl border border-white/[0.1] bg-[#090B10] px-2.5 py-1.5 text-xs text-slate-200 focus:border-indigo-400/60 focus:outline-none"
              >
                {POOL_OPTIONS.map((opt) => (
                  <option key={opt.label} value={opt.value === null ? 'ALL' : opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 2-Column Comparison Lists */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Left: OHKO + OHKO Roll */}
            <div className="space-y-4">
              <section>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                    OHKO garantizado ({ohkoFiltered.length})
                  </h3>
                  <span className="text-[10px] text-slate-500">100% en 1 golpe</span>
                </div>
                {ohkoFiltered.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/[0.08] px-3 py-6 text-center text-xs text-slate-500">
                    Ningún OHKO garantizado con este movimiento.
                  </div>
                ) : (
                  <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                    {ohkoFiltered.map(renderBenchmarkRow)}
                  </div>
                )}
              </section>

              {rollFiltered.length > 0 ? (
                <section>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                      Roll de OHKO ({rollFiltered.length})
                    </h3>
                    <span className="text-[10px] text-slate-500">Probabilidad de 1 golpe</span>
                  </div>
                  <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                    {rollFiltered.map(renderBenchmarkRow)}
                  </div>
                </section>
              ) : null}
            </div>

            {/* Right: 2HKO + 3HKO+ */}
            <div className="space-y-4">
              <section>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                    2HKO garantizado ({twoHkoFiltered.length})
                  </h3>
                  <span className="text-[10px] text-slate-500">100% en 2 golpes</span>
                </div>
                {twoHkoFiltered.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/[0.08] px-3 py-6 text-center text-xs text-slate-500">
                    Ningún 2HKO garantizado en este filtro.
                  </div>
                ) : (
                  <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                    {twoHkoFiltered.map(renderBenchmarkRow)}
                  </div>
                )}
              </section>

              {otherFiltered.length > 0 ? (
                <section>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      3HKO o menos ({otherFiltered.length})
                    </h3>
                    <span className="text-[10px] text-slate-500">Mayor daño primero</span>
                  </div>
                  <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                    {otherFiltered.map(renderBenchmarkRow)}
                  </div>
                </section>
              ) : null}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
