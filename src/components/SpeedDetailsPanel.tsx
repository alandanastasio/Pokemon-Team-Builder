import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Search,
  TrendingDown,
  TrendingUp,
  Wind,
  Zap,
} from 'lucide-react';
import { MegaBadge } from './MegaIcon';
import { NatureCompareBar, type NatureCompareItem } from './NatureCompareBar';
import { getMyPopularNatures } from '../utils/natures';
import type {
  ChampionsReferenceData,
  FormatData,
} from '../types/champions';
import type { TeamMember } from '../types/team';
import {
  clampSpUpdate,
  getEffectiveForm,
  getSpriteUrl,
  SP_STAT_MAX,
  SP_TOTAL_MAX,
  totalSp,
} from '../utils/pokemon';
import {
  analyzeSpeedTiers,
  buildSpeedBenchmarks,
  calculateRawSpeed,
  compareMySpeedNatures,
  type OpponentSpeedMode,
  type SpeedBenchmark,
} from '../utils/speed';

interface SpeedDetailsPanelProps {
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

const MODE_OPTIONS: Array<{ value: OpponentSpeedMode; label: string }> = [
  { value: 'meta', label: 'Meta (más usadas)' },
  { value: 'max', label: 'Máx. (+Vel 32 SP)' },
  { value: 'neutral32', label: '32 SP Neutro' },
];

export function SpeedDetailsPanel({
  member,
  reference,
  formatData,
  onChange,
}: SpeedDetailsPanelProps) {
  const [myTailwind, setMyTailwind] = useState(false);
  const [myScarfOverride, setMyScarfOverride] = useState<boolean | null>(null);
  const [oppTailwind, setOppTailwind] = useState(false);
  const [includeOppScarf, setIncludeOppScarf] = useState(true);
  const [oppMode, setOppMode] = useState<OpponentSpeedMode>('meta');
  const [topN, setTopN] = useState<number | null>(50);
  const [searchQuery, setSearchQuery] = useState('');

  const { effective } = getEffectiveForm(
    reference.pokedex,
    member.pokemonId,
    member.itemId
  );
  const nature = member.natureId ? reference.natures[member.natureId] : null;
  const hasEquippedScarf = member.itemId === 'choicescarf';
  const hasIronBall = member.itemId === 'ironball';
  const myScarf = myScarfOverride ?? hasEquippedScarf;
  const scarfIsSimulated = myScarfOverride !== null && myScarfOverride !== hasEquippedScarf;

  const baseSpe = effective?.baseStats.spe ?? 0;
  const rawSpe = calculateRawSpeed(baseSpe, member.sp.spe, nature);

  const usedSp = totalSp(member.sp);
  const remainingSp = SP_TOTAL_MAX - usedSp;
  const maxAllowedSpeSp = Math.min(SP_STAT_MAX, member.sp.spe + remainingSp);

  const { benchmarks, myEffBySp } = useMemo(
    () =>
      buildSpeedBenchmarks({
        myPokemonId: member.pokemonId,
        myEffectiveBaseSpe: baseSpe,
        myNature: nature,
        myMods: { scarf: myScarf, tailwind: myTailwind, ironBall: hasIronBall },
        reference,
        formatData,
        mode: oppMode,
        topN,
        oppTailwind,
        includeOppScarf,
      }),
    [
      member.pokemonId,
      baseSpe,
      nature,
      myScarf,
      myTailwind,
      hasIronBall,
      reference,
      formatData,
      oppMode,
      topN,
      oppTailwind,
      includeOppScarf,
    ]
  );

  const analysis = useMemo(
    () => analyzeSpeedTiers(member.sp.spe, benchmarks, myEffBySp),
    [member.sp.spe, benchmarks, myEffBySp]
  );

  const myNatureCandidates = useMemo(
    () => getMyPopularNatures(member.pokemonId, member.natureId, formatData, reference),
    [member.pokemonId, member.natureId, formatData, reference]
  );

  const speedCompareItems: NatureCompareItem[] = useMemo(() => {
    if (!formatData || myNatureCandidates.length === 0) return [];
    const comps = compareMySpeedNatures({
      myEffectiveBaseSpe: baseSpe,
      currentSpSpe: member.sp.spe,
      currentNature: nature,
      myMods: { scarf: myScarf, tailwind: myTailwind, ironBall: hasIronBall },
      candidates: myNatureCandidates,
      benchmarks,
    });
    return comps.map((c) => ({
      nature: c.candidate.nature,
      usage: c.candidate.usage,
      isCurrent: c.candidate.isCurrent,
      statText: `${c.effectiveSpe} Vel`,
      metricText: `Supera ${c.slowerCount}`,
      deltaText:
        c.deltaSlower !== 0
          ? `${c.deltaSlower > 0 ? '+' : ''}${c.deltaSlower}`
          : null,
      deltaTone:
        c.deltaSlower > 0
          ? 'positive'
          : c.deltaSlower < 0
          ? 'negative'
          : 'neutral',
    }));
  }, [
    formatData,
    myNatureCandidates,
    baseSpe,
    member.sp.spe,
    nature,
    myScarf,
    myTailwind,
    hasIronBall,
    benchmarks,
  ]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const matchesQuery = (b: SpeedBenchmark) =>
    !normalizedQuery ||
    b.name.toLowerCase().includes(normalizedQuery) ||
    b.pokemonId.toLowerCase().includes(normalizedQuery);

  const fasterFiltered = useMemo(
    () => analysis.faster.filter(matchesQuery),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [analysis.faster, normalizedQuery]
  );
  const tiedFiltered = useMemo(
    () => analysis.tied.filter(matchesQuery),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [analysis.tied, normalizedQuery]
  );
  const slowerFiltered = useMemo(
    () => analysis.slower.filter(matchesQuery),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [analysis.slower, normalizedQuery]
  );

  const natureLabel =
    nature?.plus === 'spe' && nature.minus !== 'spe'
      ? '+Vel (×1.1)'
      : nature?.minus === 'spe' && nature.plus !== 'spe'
      ? '−Vel (×0.9)'
      : 'Neutra';

  const setSpeSp = (nextVal: number) => {
    onChange((prev) => ({
      ...prev,
      sp: clampSpUpdate(prev.sp, 'spe', nextVal),
    }));
  };

  const renderModifierBreakdown = () => {
    const parts: string[] = [];
    if (myScarf) parts.push('Scarf ×1.5');
    if (hasIronBall) parts.push('Iron Ball ×0.5');
    if (myTailwind) parts.push('Tailwind ×2');
    if (parts.length === 0) return `Base ${baseSpe} · ${natureLabel}`;
    return `Base ${baseSpe} · ${rawSpe} (${parts.join(' + ')})`;
  };

  const renderTargetButton = (targetSp: number, label: string, tone: 'emerald' | 'cyan' | 'indigo') => {
    const needsFree = Math.max(0, targetSp - maxAllowedSpeSp);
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
        onClick={() => setSpeSp(targetSp)}
        title={
          disabled
            ? `Necesitás liberar ${needsFree} SP en otras stats para llegar a ${targetSp} SP`
            : `Ajustar SP de Velocidad a ${targetSp}`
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

  const renderBenchmarkRow = (b: SpeedBenchmark, status: 'faster' | 'tied' | 'slower') => {
    const dex = reference.pokedex[b.formId];
    const diff = b.effectiveSpe - analysis.myEffectiveSpe;
    const canApplySp = b.minSpToOutspeed !== null && b.minSpToOutspeed <= maxAllowedSpeSp;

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
              {b.isScarf ? (
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-amber-300">
                  Scarf{b.scarfUsage != null ? ` ${b.scarfUsage}%` : ''}
                </span>
              ) : null}
              {b.isMirror ? (
                <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-indigo-300">
                  Espejo
                </span>
              ) : null}
            </div>
            <div className="mt-0.5 truncate text-[10px] text-slate-500">
              {b.spreadLabel}
              {oppTailwind ? ' · Tailwind' : ''}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-0.5">
          <div className="flex items-center gap-1.5">
            <span
              className={`text-[10px] font-medium tabular-nums ${
                status === 'faster'
                  ? 'text-rose-400'
                  : status === 'tied'
                  ? 'text-amber-300'
                  : 'text-emerald-400'
              }`}
            >
              {status === 'tied' ? '=' : diff > 0 ? `+${diff}` : `${diff}`}
            </span>
            <span className="text-sm font-semibold tabular-nums text-white">
              {b.effectiveSpe}
            </span>
          </div>

          {status === 'slower' ? (
            <span className="text-[10px] tabular-nums text-slate-500">
              {b.minSpToOutspeed !== null ? `desde ${b.minSpToOutspeed} SP` : ''}
            </span>
          ) : b.minSpToOutspeed !== null ? (
            <button
              type="button"
              disabled={!canApplySp}
              onClick={() => setSpeSp(b.minSpToOutspeed!)}
              title={
                canApplySp
                  ? `Subir a ${b.minSpToOutspeed} SP para superar a ${b.name}`
                  : `Necesitás liberar ${b.minSpToOutspeed - maxAllowedSpeSp} SP en otras stats`
              }
              className={`rounded px-1.5 py-0.5 text-[10px] font-medium tabular-nums transition-colors ${
                canApplySp
                  ? 'bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/30 hover:text-white'
                  : 'cursor-not-allowed bg-white/[0.04] text-slate-500'
              }`}
            >
              {b.minSpToOutspeed} SP
            </button>
          ) : (
            <span className="text-[10px] text-rose-400/80">Inalcanzable</span>
          )}
        </div>
      </div>
    );
  };

  if (!formatData) {
    return (
      <div className="flex items-center justify-center py-16 text-sm text-slate-400">
        Cargando ranking de uso para calcular velocidades...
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
              Velocidad efectiva (Nv. 50)
            </span>
            <div className="mt-0.5 flex items-baseline gap-2.5">
              <span className="text-3xl font-bold tabular-nums text-white">
                {analysis.myEffectiveSpe}
              </span>
              <span className="text-xs text-slate-400">
                {renderModifierBreakdown()}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 tabular-nums text-emerald-300">
              <TrendingUp className="h-3.5 w-3.5" />
              Supera {analysis.slower.length}
            </span>
            {analysis.tied.length > 0 ? (
              <span className="rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-1 tabular-nums text-amber-300">
                Empata {analysis.tied.length}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/25 bg-rose-500/10 px-2.5 py-1 tabular-nums text-rose-300">
              <TrendingDown className="h-3.5 w-3.5" />
              No supera {analysis.faster.length}
            </span>
          </div>
        </div>

        <NatureCompareBar
          items={speedCompareItems}
          onSelectNature={(natureId) =>
            onChange((prev) => ({ ...prev, natureId }))
          }
        />

        {/* Inline Speed SP Control */}
        <div className="grid grid-cols-[72px_1fr_56px_auto] items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <span className="text-xs font-medium text-slate-300">Vel SP</span>
          <input
            type="range"
            min={0}
            max={SP_STAT_MAX}
            step={1}
            value={member.sp.spe}
            aria-label="SP de Velocidad en detalles"
            onChange={(e) => setSpeSp(Number(e.target.value))}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/10 accent-pink-400"
          />
          <input
            type="number"
            min={0}
            max={SP_STAT_MAX}
            value={member.sp.spe}
            aria-label="Valor numérico SP de Velocidad en detalles"
            onChange={(e) => setSpeSp(Number(e.target.value))}
            className="w-full rounded-lg border border-white/[0.1] bg-[#090B10] px-2 py-1 text-center text-xs tabular-nums text-white focus:border-pink-400/60 focus:outline-none"
          />
          <span
            className={`text-[11px] font-semibold tabular-nums ${
              remainingSp === 0 ? 'text-emerald-300' : 'text-slate-400'
            }`}
          >
            {usedSp}/{SP_TOTAL_MAX}
          </span>
        </div>

        {/* Modifier Toggles */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMyTailwind((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              myTailwind
                ? 'border-cyan-400/45 bg-cyan-500/20 text-cyan-200'
                : 'border-white/[0.09] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
            }`}
          >
            <Wind className="h-3.5 w-3.5" />
            <span>Tu Tailwind (×2)</span>
          </button>

          <button
            type="button"
            onClick={() => setMyScarfOverride(!myScarf)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              myScarf
                ? 'border-amber-400/45 bg-amber-500/20 text-amber-200'
                : 'border-white/[0.09] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            <span>Tu Scarf (×1.5)</span>
            {scarfIsSimulated ? (
              <span className="rounded bg-black/30 px-1 py-0.5 text-[9px] uppercase text-amber-200/90">
                Simulado
              </span>
            ) : null}
          </button>

          <span className="mx-1 hidden h-5 w-px bg-white/10 sm:inline-block" />

          <button
            type="button"
            onClick={() => setOppTailwind((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              oppTailwind
                ? 'border-rose-400/45 bg-rose-500/20 text-rose-200'
                : 'border-white/[0.09] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
            }`}
          >
            <Wind className="h-3.5 w-3.5" />
            <span>Tailwind rival (×2)</span>
          </button>

          <button
            type="button"
            onClick={() => setIncludeOppScarf((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              includeOppScarf
                ? 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200'
                : 'border-white/[0.09] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
            }`}
          >
            <span>Rivales con Scarf</span>
          </button>
        </div>
      </div>

      {/* SP Optimization Advisor */}
      <div className="space-y-2">
        {analysis.faster.length === 0 && analysis.tied.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              ¡Superás a todos los Pokémon de este filtro!
            </span>
            {analysis.minSpForCurrentTier < member.sp.spe
              ? renderTargetButton(
                  analysis.minSpForCurrentTier,
                  `Bajar a ${analysis.minSpForCurrentTier} SP`,
                  'emerald'
                )
              : null}
          </div>
        ) : null}

        {analysis.minSpForCurrentTier < member.sp.spe ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/[0.08] px-3.5 py-2.5 text-xs text-emerald-100">
            <span>
              <strong>Ahorro disponible:</strong> con{' '}
              <strong className="tabular-nums">{analysis.minSpForCurrentTier} SP</strong>{' '}
              (ahorrás{' '}
              <strong className="tabular-nums">
                {member.sp.spe - analysis.minSpForCurrentTier} SP
              </strong>
              ) seguís superando a los mismos{' '}
              <strong className="tabular-nums">{analysis.slower.length}</strong> Pokémon.
            </span>
            {renderTargetButton(
              analysis.minSpForCurrentTier,
              `Bajar a ${analysis.minSpForCurrentTier} SP`,
              'emerald'
            )}
          </div>
        ) : null}

        {analysis.minSpForMaxReachable < SP_STAT_MAX &&
        analysis.minSpForMaxReachable !== member.sp.spe ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-400/25 bg-cyan-500/[0.08] px-3.5 py-2.5 text-xs text-cyan-100">
            <span>
              <strong>Máximo útil:</strong> no hace falta 32 SP — con{' '}
              <strong className="tabular-nums">{analysis.minSpForMaxReachable} SP</strong>{' '}
              ya superás a los{' '}
              <strong className="tabular-nums">{analysis.maxReachableCount}</strong> Pokémon
              alcanzables.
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
              {analysis.nextBreakpoint.sp - member.sp.spe}) llegás a{' '}
              <strong className="tabular-nums">
                {analysis.nextBreakpoint.effectiveSpe}
              </strong>{' '}
              y superás a{' '}
              <strong>
                {analysis.nextBreakpoint.newlyOutsped
                  .slice(0, 3)
                  .map((b) => `${b.name}${b.isScarf ? ' (Scarf)' : ''}`)
                  .join(', ')}
                {analysis.nextBreakpoint.newlyOutsped.length > 3
                  ? ` +${analysis.nextBreakpoint.newlyOutsped.length - 3}`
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

      {/* Filters */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#090B10] p-1">
          {MODE_OPTIONS.map((opt) => {
            const active = oppMode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setOppMode(opt.value)}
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

      {/* Comparison Lists */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Left: Faster (No supera) + Ties (Empate) */}
        <div className="space-y-4">
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-300">
                No supera ({fasterFiltered.length})
              </h3>
              <span className="text-[10px] text-slate-500">
                Más cercanos primero
              </span>
            </div>
            {fasterFiltered.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.08] px-3 py-6 text-center text-xs text-slate-500">
                Ningún rival es más rápido en este filtro.
              </div>
            ) : (
              <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                {fasterFiltered.map((b) => renderBenchmarkRow(b, 'faster'))}
              </div>
            )}
          </section>

          {tiedFiltered.length > 0 ? (
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  Empate ({tiedFiltered.length})
                </h3>
                <span className="text-[10px] text-slate-500">Speed tie 50/50</span>
              </div>
              <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {tiedFiltered.map((b) => renderBenchmarkRow(b, 'tied'))}
              </div>
            </section>
          ) : null}
        </div>

        {/* Right: Slower (Supera) */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
              Supera ({slowerFiltered.length})
            </h3>
            <span className="text-[10px] text-slate-500">
              Más rápidos que vos primero
            </span>
          </div>
          {slowerFiltered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/[0.08] px-3 py-6 text-center text-xs text-slate-500">
              No superás a ningún rival en este filtro.
            </div>
          ) : (
            <div className="max-h-[26rem] space-y-1.5 overflow-y-auto pr-1">
              {slowerFiltered.map((b) => renderBenchmarkRow(b, 'slower'))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
