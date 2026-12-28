import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Gauge } from 'lucide-react';
import type {
  BattleFormat,
  ChampionsReferenceData,
  FormatData,
} from '../types/champions';
import type { Team, TeamMember } from '../types/team';
import {
  computeEffectiveSpeedForCalc,
  createCalcSideFromMember,
  createCalcSideFromPokemon,
  evaluateSideMoves,
  type CalcFieldState,
  type CalcSideState,
  type MoveCalcEvaluation,
} from '../utils/calc1v1';
import type { TerrainType, WeatherType } from '../utils/damage';
import { getEffectiveForm, getTypeHex } from '../utils/pokemon';
import { CalcSideEditor } from './CalcSideEditor';
import { TypeIcon } from './TypeBadge';

interface Calc1v1PanelProps {
  format: BattleFormat;
  reference: ChampionsReferenceData;
  formatData: FormatData | null;
  team?: Team;
  allTeams?: Team[];
  onFormatChange?: (format: BattleFormat) => void;
  onApplyToTeamSlot?: (
    slotIndex: number,
    updater: (prev: TeamMember) => TeamMember
  ) => void;
}

const WEATHER_OPTIONS: Array<{ value: WeatherType; label: string }> = [
  { value: 'none', label: 'Sin clima' },
  { value: 'sun', label: 'Sol' },
  { value: 'rain', label: 'Lluvia' },
  { value: 'snow', label: 'Nieve' },
  { value: 'sand', label: 'Arena' },
];

const TERRAIN_OPTIONS: Array<{ value: TerrainType; label: string }> = [
  { value: 'none', label: 'Sin campo' },
  { value: 'grassy', label: 'Hierba' },
  { value: 'electric', label: 'Eléctrico' },
  { value: 'psychic', label: 'Psíquico' },
];

function pickDefaultPair(
  team: Team | undefined,
  reference: ChampionsReferenceData,
  formatData: FormatData | null
): { sideA: CalcSideState; sideB: CalcSideState; slotA: number | null } {
  const rankings = formatData?.rankings ?? [];
  let sideA: CalcSideState;
  let slotA: number | null = null;

  if (team && team.members.length > 0) {
    sideA = createCalcSideFromMember(team.members[0]);
    slotA = 0;
  } else {
    const firstId =
      rankings[0]?.id ?? Object.keys(reference.pokedex).find((id) => !reference.pokedex[id].isMega) ?? '';
    sideA = createCalcSideFromPokemon(firstId, reference, formatData);
  }

  const secondId =
    rankings.find((r) => r.id !== sideA.pokemonId)?.id ??
    Object.keys(reference.pokedex).find(
      (id) => !reference.pokedex[id].isMega && id !== sideA.pokemonId
    ) ??
    sideA.pokemonId;
  const sideB = createCalcSideFromPokemon(secondId, reference, formatData);

  return { sideA, sideB, slotA };
}

export function Calc1v1Panel({
  format,
  reference,
  formatData,
  team,
  allTeams = [],
  onFormatChange,
  onApplyToTeamSlot,
}: Calc1v1PanelProps) {
  const [selectedStandaloneTeamId, setSelectedStandaloneTeamId] = useState<string>(
    allTeams[0]?.id ?? ''
  );

  const activeTeam =
    team ?? allTeams.find((t) => t.id === selectedStandaloneTeamId);

  const [initialized, setInitialized] = useState(false);
  const [sideA, setSideA] = useState<CalcSideState>(() =>
    pickDefaultPair(team, reference, formatData).sideA
  );
  const [sideB, setSideB] = useState<CalcSideState>(() =>
    pickDefaultPair(team, reference, formatData).sideB
  );
  const [sideATeamSlot, setSideATeamSlot] = useState<number | null>(() =>
    pickDefaultPair(team, reference, formatData).slotA
  );

  const [field, setField] = useState<CalcFieldState>({
    weather: 'none',
    terrain: 'none',
    doublesSpread: format === 'doubles',
  });

  const [focused, setFocused] = useState<{
    attacker: 'A' | 'B';
    slotIndex: number;
  }>({ attacker: 'A', slotIndex: 0 });

  // Once formatData finishes loading on first mount, re-seed defaults with real usage sets
  useEffect(() => {
    if (initialized || !formatData) return;
    const defaults = pickDefaultPair(team, reference, formatData);
    setSideA(defaults.sideA);
    setSideB(defaults.sideB);
    setSideATeamSlot(defaults.slotA);
    setInitialized(true);
  }, [initialized, formatData, team, reference]);

  useEffect(() => {
    setField((prev) => ({
      ...prev,
      doublesSpread: format === 'doubles',
    }));
  }, [format]);

  const evalsA = useMemo(
    () => evaluateSideMoves(sideA, sideB, format, field, reference),
    [sideA, sideB, format, field, reference]
  );
  const evalsB = useMemo(
    () => evaluateSideMoves(sideB, sideA, format, field, reference),
    [sideB, sideA, format, field, reference]
  );

  const speedA = useMemo(
    () => computeEffectiveSpeedForCalc(sideA, reference, field),
    [sideA, reference, field]
  );
  const speedB = useMemo(
    () => computeEffectiveSpeedForCalc(sideB, reference, field),
    [sideB, reference, field]
  );

  const formA = getEffectiveForm(reference.pokedex, sideA.pokemonId, sideA.itemId);
  const formB = getEffectiveForm(reference.pokedex, sideB.pokemonId, sideB.itemId);
  const nameA = formA.effective?.name ?? sideA.pokemonId;
  const nameB = formB.effective?.name ?? sideB.pokemonId;

  const focusedEval: MoveCalcEvaluation =
    focused.attacker === 'A'
      ? evalsA[focused.slotIndex] ?? evalsA[0]
      : evalsB[focused.slotIndex] ?? evalsB[0];

  const handleSwapSides = () => {
    setSideA(sideB);
    setSideB(sideA);
    setSideATeamSlot(null);
    setFocused((prev) => ({
      attacker: prev.attacker === 'A' ? 'B' : 'A',
      slotIndex: prev.slotIndex,
    }));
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

  const renderMoveList = (
    attackerSide: 'A' | 'B',
    label: string,
    evals: MoveCalcEvaluation[],
    accent: 'indigo' | 'rose'
  ) => (
    <div className="space-y-2 rounded-2xl border border-white/[0.08] bg-[#0B0F19]/70 p-3.5">
      <div
        className={`text-[11px] font-semibold uppercase tracking-wider ${
          accent === 'indigo' ? 'text-indigo-300' : 'text-rose-300'
        }`}
      >
        {label}
      </div>
      <div className="space-y-1.5">
        {evals.map((ev) => {
          const isSelected =
            focused.attacker === attackerSide &&
            focused.slotIndex === ev.slotIndex;
          const displayType = ev.effectiveType ?? ev.move?.type ?? null;
          const borderColor = displayType ? getTypeHex(displayType) : undefined;
          const pctText = ev.damage
            ? ev.damage.tier === 'immune'
              ? '0%'
              : `${ev.damage.minPct.toFixed(1)}%–${ev.damage.maxPct.toFixed(1)}%`
            : '—';

          return (
            <button
              key={ev.slotIndex}
              type="button"
              onClick={() =>
                setFocused({ attacker: attackerSide, slotIndex: ev.slotIndex })
              }
              style={
                borderColor
                  ? { borderColor }
                  : undefined
              }
              className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-all ${
                borderColor ? 'border-2' : 'border border-white/[0.07]'
              } ${
                isSelected
                  ? 'bg-white/[0.11] shadow-sm'
                  : 'bg-[#090B10]/85 hover:bg-white/[0.06]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                {displayType ? (
                  <TypeIcon type={displayType} className="h-4 w-4 shrink-0" />
                ) : null}
                <span className="truncate text-xs font-medium text-white">
                  {ev.move ? ev.move.name : '(Vacío)'}
                </span>
                {ev.damage ? renderEffectivenessBadge(ev.damage.effectiveness) : null}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <span className="text-xs font-semibold tabular-nums text-slate-100">
                  {pctText}
                </span>
                <span
                  className={`hidden rounded px-1.5 py-0.5 text-[9px] font-semibold sm:inline-block ${
                    ev.damage?.tier === 'ohko'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : ev.damage?.tier === 'ohko-roll'
                      ? 'bg-amber-500/20 text-amber-300'
                      : ev.damage?.tier === '2hko'
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'bg-white/[0.06] text-slate-400'
                  }`}
                >
                  {ev.koText}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  const defenderHp = focusedEval.defenderHp || 1;
  const maxRemHp = focusedEval.damage
    ? Math.max(0, defenderHp - focusedEval.damage.minDmg)
    : defenderHp;
  const minRemHp = focusedEval.damage
    ? Math.max(0, defenderHp - focusedEval.damage.maxDmg)
    : defenderHp;
  const minRemPct = (minRemHp / defenderHp) * 100;
  const maxRemPct = (maxRemHp / defenderHp) * 100;
  const hpBarColor =
    minRemPct <= 20
      ? 'bg-rose-500'
      : minRemPct <= 50
      ? 'bg-amber-400'
      : 'bg-emerald-400';

  return (
    <div className="space-y-4">
      {/* Top speed bar + swap */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#0F1420]/90 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Gauge className="h-4 w-4 text-pink-300" />
          <span className="font-semibold text-white">
            {nameA} <span className="tabular-nums text-indigo-300">({speedA})</span>
          </span>
          <span className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-xs font-bold text-amber-300">
            {speedA > speedB ? '>' : speedA < speedB ? '<' : '='}
          </span>
          <span className="font-semibold text-white">
            {nameB} <span className="tabular-nums text-rose-300">({speedB})</span>
          </span>
          <span className="text-[11px] text-slate-400">
            {speedA > speedB
              ? `· ${nameA} ataca primero`
              : speedB > speedA
              ? `· ${nameB} ataca primero`
              : '· Empate de velocidad (50/50)'}
          </span>
        </div>

        <button
          type="button"
          onClick={handleSwapSides}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/[0.1] hover:text-white"
        >
          <ArrowLeftRight className="h-3.5 w-3.5 text-cyan-300" />
          <span>Intercambiar A ⇄ B</span>
        </button>
      </div>

      {/* Bidirectional Damage Matrix */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {renderMoveList('A', `${nameA} → ${nameB}`, evalsA, 'indigo')}
        {renderMoveList('B', `${nameB} → ${nameA}`, evalsB, 'rose')}
      </div>

      {/* Focused Move Detail Card */}
      <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#0F1420]/90 p-4">
        <p className="text-sm font-medium leading-relaxed text-white">
          {focusedEval.sentence}
        </p>

        {focusedEval.damage ? (
          <>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>PS restantes tras 1 golpe</span>
                <span className="font-semibold tabular-nums text-slate-200">
                  {minRemHp}–{maxRemHp} / {defenderHp} PS ({minRemPct.toFixed(1)}%–
                  {maxRemPct.toFixed(1)}%)
                </span>
              </div>
              <div className="relative h-3 w-full overflow-hidden rounded-full bg-[#090B10]">
                <div
                  className={`absolute inset-y-0 left-0 opacity-35 ${hpBarColor}`}
                  style={{ width: `${Math.max(0, Math.min(100, maxRemPct))}%` }}
                />
                <div
                  className={`absolute inset-y-0 left-0 ${hpBarColor}`}
                  style={{ width: `${Math.max(0, Math.min(100, minRemPct))}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.06] bg-[#090B10]/80 px-3 py-2 font-mono text-[11px] text-slate-300">
              <span className="mr-2 font-sans text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                16 rolls:
              </span>
              ({focusedEval.damage.rolls.join(', ')})
            </div>
          </>
        ) : null}
      </div>

      {/* Compact Field Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/[0.08] bg-[#0B0F19]/80 px-4 py-3">
        {onFormatChange ? (
          <div className="flex rounded-lg border border-white/[0.1] bg-[#090B10] p-0.5">
            <button
              type="button"
              onClick={() => onFormatChange('doubles')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                format === 'doubles'
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Dobles
            </button>
            <button
              type="button"
              onClick={() => onFormatChange('singles')}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                format === 'singles'
                  ? 'bg-violet-500/20 text-violet-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Individuales
            </button>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-1">
          {WEATHER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setField((prev) => ({ ...prev, weather: opt.value }))}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                field.weather === opt.value
                  ? 'border-amber-400/45 bg-amber-500/20 text-amber-200'
                  : 'border-white/[0.07] bg-white/[0.02] text-slate-400 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {TERRAIN_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setField((prev) => ({ ...prev, terrain: opt.value }))}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                field.terrain === opt.value
                  ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200'
                  : 'border-white/[0.07] bg-white/[0.02] text-slate-400 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {format === 'doubles' ? (
          <button
            type="button"
            onClick={() =>
              setField((prev) => ({
                ...prev,
                doublesSpread: !prev.doublesSpread,
              }))
            }
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
              field.doublesSpread
                ? 'border-indigo-400/45 bg-indigo-500/20 text-indigo-200'
                : 'border-white/[0.07] bg-white/[0.02] text-slate-400 hover:text-white'
            }`}
          >
            Spread (×0.75)
          </button>
        ) : null}

        {!team && allTeams.length > 0 ? (
          <div className="ml-auto flex items-center gap-2">
            <span className="text-[11px] text-slate-400">Equipo:</span>
            <select
              value={selectedStandaloneTeamId}
              onChange={(e) => {
                setSelectedStandaloneTeamId(e.target.value);
                setSideATeamSlot(null);
              }}
              className="rounded-lg border border-white/[0.1] bg-[#090B10] px-2.5 py-1 text-xs text-white focus:border-indigo-400/50 focus:outline-none"
            >
              {allTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      {/* Side A & Side B Editors */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <CalcSideEditor
          title="Lado A · Tu Pokémon"
          accent="indigo"
          side={sideA}
          reference={reference}
          formatData={formatData}
          teamMembers={activeTeam?.members}
          activeTeamSlot={sideATeamSlot}
          onLoadTeamSlot={(idx) => {
            const tm = activeTeam?.members[idx];
            if (!tm) return;
            setSideA(createCalcSideFromMember(tm));
            setSideATeamSlot(idx);
          }}
          canSaveToTeam={Boolean(team && onApplyToTeamSlot && sideATeamSlot !== null)}
          onSaveToTeam={
            team && onApplyToTeamSlot && sideATeamSlot !== null
              ? () => {
                  onApplyToTeamSlot(sideATeamSlot, (prev) => ({
                    ...prev,
                    pokemonId: sideA.pokemonId,
                    itemId: sideA.itemId,
                    abilityId: sideA.abilityId,
                    natureId: sideA.natureId,
                    moves: sideA.moves.filter(Boolean),
                    sp: { ...sideA.sp },
                  }));
                }
              : undefined
          }
          onChange={setSideA}
          onSelectSpecies={(pokemonId) => {
            setSideA(createCalcSideFromPokemon(pokemonId, reference, formatData));
            setSideATeamSlot(null);
          }}
        />

        <CalcSideEditor
          title="Lado B · Rival"
          accent="rose"
          side={sideB}
          reference={reference}
          formatData={formatData}
          teamMembers={activeTeam?.members}
          onLoadTeamSlot={(idx) => {
            const tm = activeTeam?.members[idx];
            if (!tm) return;
            setSideB(createCalcSideFromMember(tm));
          }}
          onChange={setSideB}
          onSelectSpecies={(pokemonId) => {
            setSideB(createCalcSideFromPokemon(pokemonId, reference, formatData));
          }}
        />
      </div>
    </div>
  );
}
