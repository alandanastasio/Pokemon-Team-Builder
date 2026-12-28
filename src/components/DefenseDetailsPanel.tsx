import { useMemo, useState } from 'react';
import { Search, Shield, ShieldCheck } from 'lucide-react';
import type {
  BattleFormat,
  ChampionsReferenceData,
  FormatData,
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
  analyzeDefense,
  inferDefaultField,
  RESIST_BERRIES,
  type AttackerOffenseMode,
  type DefenseBenchmark,
  type StatStage,
  type TerrainType,
  type WeatherType,
} from '../utils/damage';
import { MegaBadge } from './MegaIcon';
import { NatureCompareBar, type NatureCompareItem } from './NatureCompareBar';
import { getMyPopularNatures } from '../utils/natures';

interface DefenseDetailsPanelProps {
  statKey: 'def' | 'spd';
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

const MODE_OPTIONS: Array<{ value: AttackerOffenseMode; label: string }> = [
  { value: 'meta', label: 'Meta (más usadas)' },
  { value: 'max', label: 'Máx. (+Atk/+SpA 32 SP)' },
];

const STAGES: StatStage[] = [-1, 0, 1, 2];

export function DefenseDetailsPanel({
  statKey,
  format,
  member,
  reference,
  formatData,
  onChange,
}: DefenseDetailsPanelProps) {
  const isDef = statKey === 'def';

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

  const [attackerOffenseMode, setAttackerOffenseMode] =
    useState<AttackerOffenseMode>('meta');
  const [attackerStage, setAttackerStage] = useState<StatStage>(0);
  const [defenderScreen, setDefenderScreen] = useState<boolean>(false);
  const [attackerBurned, setAttackerBurned] = useState<boolean>(false);
  const [doublesSpread, setDoublesSpread] = useState<boolean>(format === 'doubles');
  const [includeOppItems, setIncludeOppItems] = useState<boolean>(true);
  const [weather, setWeather] = useState<WeatherType>(defaultField.weather);
  const [terrain, setTerrain] = useState<TerrainType>(defaultField.terrain);
  const [topN, setTopN] = useState<number | null>(50);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const usedSp = totalSp(member.sp);
  const remainingSp = SP_TOTAL_MAX - usedSp;
  const currentSp = member.sp[statKey];
  const maxAllowedSp = Math.min(SP_STAT_MAX, currentSp + remainingSp);

  const myNatureCandidates = useMemo(
    () => getMyPopularNatures(member.pokemonId, member.natureId, formatData, reference),
    [member.pokemonId, member.natureId, formatData, reference]
  );

  const analysis = useMemo(() => {
    if (!effective || !formatData) return null;
    return analyzeDefense({
      statKey,
      myPokemonId: member.pokemonId,
      myEffectiveDex: effective,
      myNature: nature,
      mySp: member.sp,
      myItemId: member.itemId ?? null,
      myAbilityId: effectiveAbilityId,
      format,
      weather,
      terrain,
      attackerStage,
      attackerBurned,
      defenderScreen,
      doublesSpread,
      attackerOffenseMode,
      includeOppItems,
      topN,
      reference,
      formatData,
      myNatureCandidates,
    });
  }, [
    effective,
    formatData,
    statKey,
    member.pokemonId,
    nature,
    member.sp,
    member.itemId,
    effectiveAbilityId,
    format,
    weather,
    terrain,
    attackerStage,
    attackerBurned,
    defenderScreen,
    doublesSpread,
    attackerOffenseMode,
    includeOppItems,
    topN,
    reference,
    myNatureCandidates,
  ]);

  const defenseCompareItems: NatureCompareItem[] = useMemo(() => {
    if (!analysis) return [];
    const label = isDef ? 'Def' : 'SpD';
    return analysis.natureComparisons.map((c) => {
      const deltaPrimary = c.deltaSurvive1 !== 0 ? c.deltaSurvive1 : c.deltaSurvive2;
      const deltaText =
        c.deltaSurvive1 !== 0
          ? `${c.deltaSurvive1 > 0 ? '+' : ''}${c.deltaSurvive1} aguanta 1`
          : c.deltaSurvive2 !== 0
          ? `${c.deltaSurvive2 > 0 ? '+' : ''}${c.deltaSurvive2} aguanta 2+`
          : null;
      return {
        nature: c.candidate.nature,
        usage: c.candidate.usage,
        isCurrent: c.candidate.isCurrent,
        statText: `${c.statValue} ${label}`,
        metricText: `1G: ${c.survive1Count} · 2G+: ${c.survive2Count}`,
        deltaText,
        deltaTone:
          deltaPrimary > 0
            ? 'positive'
            : deltaPrimary < 0
            ? 'negative'
            : 'neutral',
      };
    });
  }, [analysis, isDef]);

  const setDefenseSp = (nextVal: number) => {
    onChange((prev) => ({
      ...prev,
      sp: clampSpUpdate(prev.sp, statKey, nextVal),
    }));
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const matchesQuery = (b: DefenseBenchmark) =>
    !normalizedQuery ||
    b.name.toLowerCase().includes(normalizedQuery) ||
    b.pokemonId.toLowerCase().includes(normalizedQuery) ||
    b.move.name.toLowerCase().includes(normalizedQuery);

  const ohkoDangerFiltered = (analysis?.ohkoDanger ?? []).filter(matchesQuery);
  const ohkoRollDangerFiltered = (analysis?.ohkoRollDanger ?? []).filter(matchesQuery);
  const survives1Filtered = (analysis?.survives1 ?? []).filter(matchesQuery);
  const survives2Filtered = (analysis?.survives2 ?? []).filter(matchesQuery);

  const defItemNote = useMemo(() => {
    if (!member.itemId) return null;
    if (!isDef && member.itemId === 'assaultvest') return 'Assault Vest (SpD ×1.5)';
    if (member.itemId === 'eviolite') return 'Eviolite (×1.5)';
    if (member.itemId in RESIST_BERRIES) {
      return `${reference.items[member.itemId]?.name ?? member.itemId} (Baya -50%)`;
    }
    return null;
  }, [isDef, member.itemId, reference.items]);

  const renderTargetButton = (
    targetSp: number,
    label: string,
    tone: 'emerald' | 'cyan' | 'indigo'
  ) => {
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
        onClick={() => setDefenseSp(targetSp)}
        title={
          disabled
            ? `Necesitás liberar ${needsFree} SP en otras stats para llegar a ${targetSp} SP`
            : `Ajustar SP de ${isDef ? 'Def' : 'SpD'} a ${targetSp}`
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
        <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[9px] font-semibold text-rose-200">
          ×4
        </span>
      );
    }
    if (eff >= 2) {
      return (
        <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-rose-300">
          ×2
        </span>
      );
    }
    if (eff < 1) {
      return (
        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300">
          ×{eff}
        </span>
      );
    }
    return null;
  };

  const renderBenchmarkRow = (
    b: DefenseBenchmark,
    bucket: 'ohko' | 'roll' | 'surv1' | 'surv2'
  ) => {
    const dex = reference.pokedex[b.formId];
    const d = b.damage;
    const isImmune = d.tier === 'immune';

    const targetSpBtn =
      bucket === 'ohko' || bucket === 'roll'
        ? b.minSpToSurvive1 !== null
          ? { sp: b.minSpToSurvive1, text: `Sobrevive: ${b.minSpToSurvive1} SP` }
          : null
        : bucket === 'surv1' && b.minSpToSurvive2 !== null
        ? { sp: b.minSpToSurvive2, text: `2+ golpes: ${b.minSpToSurvive2} SP` }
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
              {b.attackerItemName ? (
                <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[9px] font-medium text-indigo-300">
                  {b.attackerItemName}
                </span>
              ) : null}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span
                className="inline-flex items-center gap-1 rounded-md border-2 bg-[#090B10] px-1.5 py-0.5 text-[10px] font-medium text-slate-100"
                style={{ borderColor: getTypeHex(b.move.type) }}
              >
                <TypeIcon type={b.move.type} className="h-3.5 w-3.5" />
                <span>{b.move.name}</span>
              </span>
              {renderEffectivenessBadge(d.effectiveness)}
              <span className="truncate text-[10px] text-slate-500">
                {b.attackerStatLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-0.5">
          <span
            className={`text-xs font-semibold tabular-nums ${
              bucket === 'ohko'
                ? 'text-rose-300'
                : bucket === 'roll'
                ? 'text-amber-300'
                : bucket === 'surv1'
                ? 'text-sky-300'
                : 'text-emerald-300'
            }`}
          >
            {isImmune
              ? '0%'
              : `${d.minPct.toFixed(1)}%–${d.maxPct.toFixed(1)}%`}
          </span>

          {bucket === 'roll' ? (
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] tabular-nums text-amber-300/90">
                {d.ohkoChance.toFixed(0)}% KO
              </span>
              {targetSpBtn ? (
                <button
                  type="button"
                  disabled={!canApply}
                  onClick={() => setDefenseSp(targetSpBtn.sp)}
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
              ) : (
                <span className="text-[10px] text-rose-400/80">Inalcanzable</span>
              )}
            </div>
          ) : bucket === 'ohko' ? (
            targetSpBtn ? (
              <button
                type="button"
                disabled={!canApply}
                onClick={() => setDefenseSp(targetSpBtn.sp)}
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
            ) : (
              <span className="text-[10px] text-rose-400/80">Inalcanzable</span>
            )
          ) : bucket === 'surv1' ? (
            <div className="flex items-center gap-1.5">
              {b.minSpToSurvive1 !== null ? (
                <span className="text-[10px] tabular-nums text-slate-500">
                  desde {b.minSpToSurvive1} SP
                </span>
              ) : null}
              {targetSpBtn ? (
                <button
                  type="button"
                  disabled={!canApply}
                  onClick={() => setDefenseSp(targetSpBtn.sp)}
                  title={
                    canApply
                      ? `Subir a ${targetSpBtn.sp} SP para aguantar 2 golpes`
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
          ) : (
            <span className="text-[10px] tabular-nums text-slate-500">
              {isImmune
                ? 'Inmune'
                : b.minSpToSurvive2 !== null
                ? `desde ${b.minSpToSurvive2} SP`
                : ''}
            </span>
          )}
        </div>
      </div>
    );
  };

  if (!formatData || !analysis) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-slate-400">
        {isDef ? (
          <Shield className="h-6 w-6 text-slate-500" />
        ) : (
          <ShieldCheck className="h-6 w-6 text-slate-500" />
        )}
        <span>Cargando amenazas del meta...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary & Live SP Slider */}
      <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0B0F19]/80 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-500">
              {isDef ? 'Defensa física (Nv. 50)' : 'Defensa especial (Nv. 50)'}
            </span>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-2.5">
              <span className="text-3xl font-bold tabular-nums text-white">
                {analysis.effectiveStatValue} {isDef ? 'Def' : 'SpD'}
              </span>
              <span className="text-xs text-slate-400">
                Base {effective?.baseStats[statKey] ?? 0} · {analysis.myHp} PS
                {analysis.effectiveStatValue !== analysis.rawStatValue
                  ? ` · Raw ${analysis.rawStatValue}`
                  : ''}
                {defItemNote ? ` · ${defItemNote}` : ''}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            <span className="rounded-full border border-rose-400/25 bg-rose-500/10 px-2.5 py-1 tabular-nums text-rose-300">
              OHKO {analysis.ohkoDanger.length}
            </span>
            {analysis.ohkoRollDanger.length > 0 ? (
              <span className="rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-1 tabular-nums text-amber-300">
                Riesgo {analysis.ohkoRollDanger.length}
              </span>
            ) : null}
            <span className="rounded-full border border-sky-400/25 bg-sky-500/10 px-2.5 py-1 tabular-nums text-sky-300">
              Aguanta 1 {analysis.survives1.length}
            </span>
            <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 tabular-nums text-emerald-300">
              Aguanta 2+ {analysis.survives2.length}
            </span>
          </div>
        </div>

        <NatureCompareBar
          items={defenseCompareItems}
          onSelectNature={(natureId) =>
            onChange((prev) => ({ ...prev, natureId }))
          }
        />

        {/* Inline SP Slider */}
        <div className="grid grid-cols-[72px_1fr_56px_auto] items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <span className="text-xs font-medium text-slate-300">
            {isDef ? 'Def SP' : 'SpD SP'}
          </span>
          <input
            type="range"
            min={0}
            max={SP_STAT_MAX}
            step={1}
            value={currentSp}
            aria-label={`SP de ${isDef ? 'Defensa' : 'Defensa Especial'} en detalles`}
            onChange={(e) => setDefenseSp(Number(e.target.value))}
            className={`h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/10 ${
              isDef ? 'accent-amber-400' : 'accent-indigo-400'
            }`}
          />
          <input
            type="number"
            min={0}
            max={SP_STAT_MAX}
            value={currentSp}
            aria-label={`Valor numérico SP de ${isDef ? 'Defensa' : 'Defensa Especial'}`}
            onChange={(e) => setDefenseSp(Number(e.target.value))}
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
                title={`Etapa ofensiva del rival: ${st > 0 ? `+${st}` : st}`}
                className={`rounded-md px-2 py-1 text-[11px] font-medium tabular-nums transition-colors ${
                  attackerStage === st
                    ? isDef
                      ? 'bg-amber-500/25 text-amber-200'
                      : 'bg-indigo-500/25 text-indigo-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {st > 0 ? `+${st}` : st}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setDefenderScreen((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              defenderScreen
                ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                : 'border-white/[0.09] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
            }`}
          >
            {isDef ? 'Tu Reflect' : 'Tu Light Screen'}
          </button>

          {isDef ? (
            <button
              type="button"
              onClick={() => setAttackerBurned((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                attackerBurned
                  ? 'border-orange-400/40 bg-orange-500/20 text-orange-200'
                  : 'border-white/[0.09] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
              }`}
            >
              Rival quemado
            </button>
          ) : null}

          {format === 'doubles' ? (
            <button
              type="button"
              onClick={() => setDoublesSpread((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                doublesSpread
                  ? 'border-amber-400/40 bg-amber-500/20 text-amber-200'
                  : 'border-white/[0.09] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
              }`}
            >
              Área ×0.75
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setIncludeOppItems((v) => !v)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              includeOppItems
                ? 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200'
                : 'border-white/[0.09] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
            }`}
          >
            Objetos of. rivales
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
              ) sobrevivís exactamente a los mismos{' '}
              <strong className="tabular-nums">{analysis.survive1Count}</strong> ataques (1 golpe) y{' '}
              <strong className="tabular-nums">{analysis.survive2Count}</strong> (2+ golpes).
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
              ya sobrevivís a los{' '}
              <strong className="tabular-nums">{analysis.maxReachableSurvive1Count}</strong> ataques
              alcanzables ({analysis.maxReachableSurvive2Count} en 2+ golpes).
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
              {analysis.nextBreakpoint.sp - currentSp}) pasás a{' '}
              <strong>
                {analysis.nextBreakpoint.kind === 'survive1'
                  ? 'aguantar 1 golpe'
                  : 'aguantar 2+ golpes'}
              </strong>{' '}
              contra{' '}
              <strong>
                {analysis.nextBreakpoint.newlySurvived
                  .slice(0, 3)
                  .map((b) => `${b.name} (${b.move.name})`)
                  .join(', ')}
                {analysis.nextBreakpoint.newlySurvived.length > 3
                  ? ` +${analysis.nextBreakpoint.newlySurvived.length - 3}`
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

      {/* Filter Bar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#090B10] p-1">
          {MODE_OPTIONS.map((opt) => {
            const active = attackerOffenseMode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setAttackerOffenseMode(opt.value)}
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
          <div className="relative flex-1 sm:w-52">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtrar rival o ataque..."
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
        {/* Left: OHKO Danger + Roll Danger */}
        <div className="space-y-4">
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-300">
                Te hace OHKO ({ohkoDangerFiltered.length})
              </h3>
              <span className="text-[10px] text-slate-500">
                Más cercanos primero
              </span>
            </div>
            {ohkoDangerFiltered.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.08] px-3 py-6 text-center text-xs text-slate-500">
                Ningún rival garantiza OHKO en este filtro.
              </div>
            ) : (
              <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                {ohkoDangerFiltered.map((b) => renderBenchmarkRow(b, 'ohko'))}
              </div>
            )}
          </section>

          {ohkoRollDangerFiltered.length > 0 ? (
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  Riesgo de OHKO ({ohkoRollDangerFiltered.length})
                </h3>
                <span className="text-[10px] text-slate-500">
                  Probabilidad de caer en 1 golpe
                </span>
              </div>
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {ohkoRollDangerFiltered.map((b) => renderBenchmarkRow(b, 'roll'))}
              </div>
            </section>
          ) : null}
        </div>

        {/* Right: Survives 1 + Survives 2+ */}
        <div className="space-y-4">
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                Aguanta 1 golpe ({survives1Filtered.length})
              </h3>
              <span className="text-[10px] text-slate-500">
                Mayor daño primero
              </span>
            </div>
            {survives1Filtered.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.08] px-3 py-6 text-center text-xs text-slate-500">
                No hay ataques en este rango.
              </div>
            ) : (
              <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                {survives1Filtered.map((b) => renderBenchmarkRow(b, 'surv1'))}
              </div>
            )}
          </section>

          {survives2Filtered.length > 0 ? (
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  Aguanta 2+ golpes ({survives2Filtered.length})
                </h3>
                <span className="text-[10px] text-slate-500">
                  Mayor daño primero
                </span>
              </div>
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                {survives2Filtered.map((b) => renderBenchmarkRow(b, 'surv2'))}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
