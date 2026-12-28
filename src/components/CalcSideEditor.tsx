import { useMemo, useState } from 'react';
import {
  Check,
  Flame,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sparkles,
  Users,
  Wind,
  Zap,
} from 'lucide-react';
import type {
  ChampionsReferenceData,
  FormatData,
  ItemEntry,
  MoveEntry,
  NatureEntry,
  StatKey,
} from '../types/champions';
import type { TeamMember } from '../types/team';
import type { CalcSideState } from '../utils/calc1v1';
import type { StatStage } from '../utils/damage';
import {
  calculateLevel50Stats,
  clampSpUpdate,
  EMPTY_SP,
  formatCategoryShort,
  formatNatureEffect,
  getEffectiveForm,
  getSpriteUrl,
  getTypeHex,
  SP_STAT_MAX,
  SP_TOTAL_MAX,
  STAT_META,
  toId,
  totalSp,
} from '../utils/pokemon';
import { ItemIcon } from './ItemIcon';
import { MegaBadge } from './MegaIcon';
import { TypeBadge } from './TypeBadge';

interface CalcSideEditorProps {
  title: string;
  accent: 'indigo' | 'rose';
  side: CalcSideState;
  reference: ChampionsReferenceData;
  formatData: FormatData | null;
  teamMembers?: TeamMember[];
  activeTeamSlot?: number | null;
  onLoadTeamSlot?: (slotIndex: number) => void;
  canSaveToTeam?: boolean;
  onSaveToTeam?: () => void;
  onChange: (updater: (prev: CalcSideState) => CalcSideState) => void;
  onSelectSpecies: (pokemonId: string) => void;
}

const STAGE_OPTIONS: StatStage[] = [6, 5, 4, 3, 2, 1, 0, -1, -2, -3, -4, -5, -6];

const SLIDER_ACCENT: Record<StatKey, string> = {
  hp: 'accent-emerald-400',
  atk: 'accent-orange-400',
  def: 'accent-amber-400',
  spa: 'accent-sky-400',
  spd: 'accent-indigo-400',
  spe: 'accent-pink-400',
};

export function CalcSideEditor({
  title,
  accent,
  side,
  reference,
  formatData,
  teamMembers,
  activeTeamSlot = null,
  onLoadTeamSlot,
  canSaveToTeam = false,
  onSaveToTeam,
  onChange,
  onSelectSpecies,
}: CalcSideEditorProps) {
  const [speciesQuery, setSpeciesQuery] = useState('');
  const [savedFeedback, setSavedFeedback] = useState(false);

  const usage = formatData?.pokemon[side.pokemonId];
  const { base, effective, isMegaActive } = getEffectiveForm(
    reference.pokedex,
    side.pokemonId,
    side.itemId
  );
  const currentItem = side.itemId ? reference.items[side.itemId] ?? null : null;
  const currentNature = side.natureId
    ? reference.natures[side.natureId] ?? null
    : null;

  const finalStats = useMemo(() => {
    if (!effective) return null;
    return calculateLevel50Stats(effective.baseStats, side.sp, currentNature);
  }, [effective, side.sp, currentNature]);

  const usedSp = totalSp(side.sp);
  const remainingSp = SP_TOTAL_MAX - usedSp;

  const speciesOptions = useMemo(() => {
    const q = speciesQuery.trim().toLowerCase();
    const rankingList = formatData?.rankings ?? [];
    const seen = new Set<string>();
    const ranked: Array<{ id: string; name: string; rank: number | null }> = [];
    for (const r of rankingList) {
      if (seen.has(r.id)) continue;
      seen.add(r.id);
      const entry = reference.pokedex[r.id];
      if (!entry) continue;
      if (!q || entry.name.toLowerCase().includes(q) || r.id.includes(q)) {
        ranked.push({ id: r.id, name: entry.name, rank: r.rank });
      }
    }
    const others: Array<{ id: string; name: string; rank: null }> = [];
    for (const entry of Object.values(reference.pokedex)) {
      if (entry.isMega || seen.has(entry.id)) continue;
      if (!q || entry.name.toLowerCase().includes(q) || entry.id.includes(q)) {
        others.push({ id: entry.id, name: entry.name, rank: null });
      }
    }
    others.sort((a, b) => a.name.localeCompare(b.name));
    const combined = [...ranked, ...others];
    if (
      side.pokemonId &&
      reference.pokedex[side.pokemonId] &&
      !combined.some((item) => item.id === side.pokemonId)
    ) {
      combined.unshift({
        id: side.pokemonId,
        name: reference.pokedex[side.pokemonId].name,
        rank: formatData?.pokemon[side.pokemonId]?.rank ?? null,
      });
    }
    return combined;
  }, [formatData, reference.pokedex, speciesQuery, side.pokemonId]);

  const itemOptions = useMemo(() => {
    const popular: Array<{ item: ItemEntry; usage?: number }> = [];
    const seen = new Set<string>();
    for (const u of usage?.items ?? []) {
      const it = reference.items[u.id];
      if (it && !seen.has(it.id)) {
        seen.add(it.id);
        popular.push({ item: it, usage: u.usage });
      }
    }
    const others = Object.values(reference.items)
      .filter((it) => !seen.has(it.id))
      .sort((a, b) => a.name.localeCompare(b.name));
    return { popular, others };
  }, [reference.items, usage]);

  const abilityOptions = useMemo(() => {
    if (!base) return [];
    const usageMap = new Map(
      (usage?.abilities ?? []).map((a) => [a.id, a.usage])
    );
    const seen = new Set<string>();
    const list: Array<{ id: string; name: string; usage?: number }> = [];
    for (const abName of Object.values(base.abilities)) {
      const id = toId(abName);
      if (seen.has(id)) continue;
      seen.add(id);
      list.push({
        id,
        name: reference.abilities[id]?.name ?? abName,
        usage: usageMap.get(id),
      });
    }
    for (const u of usage?.abilities ?? []) {
      if (seen.has(u.id)) continue;
      const entry = reference.abilities[u.id];
      if (entry) {
        seen.add(u.id);
        list.push({ id: u.id, name: entry.name, usage: u.usage });
      }
    }
    return list;
  }, [base, reference.abilities, usage]);

  const natureOptions = useMemo(() => {
    const popular: Array<{ nature: NatureEntry; usage: number }> = [];
    const seen = new Set<string>();
    for (const u of usage?.natures ?? []) {
      const nat = reference.natures[u.id];
      if (nat && !seen.has(nat.id)) {
        seen.add(nat.id);
        popular.push({ nature: nat, usage: u.usage });
      }
    }
    const others = Object.values(reference.natures)
      .filter((nat) => !seen.has(nat.id))
      .sort((a, b) => a.name.localeCompare(b.name));
    return { popular, others };
  }, [reference.natures, usage]);

  const moveOptions = useMemo(() => {
    const popular: Array<{ move: MoveEntry; usage: number }> = [];
    const seen = new Set<string>();
    for (const u of usage?.moves ?? []) {
      const mv = reference.moves[u.id];
      if (mv && !seen.has(mv.id)) {
        seen.add(mv.id);
        popular.push({ move: mv, usage: u.usage });
      }
    }
    const learnsetIds = reference.learnsets[side.pokemonId]?.moves ?? [];
    const learnset: MoveEntry[] = [];
    for (const id of learnsetIds) {
      if (seen.has(id)) continue;
      const mv = reference.moves[id];
      if (mv) {
        seen.add(id);
        learnset.push(mv);
      }
    }
    learnset.sort((a, b) => a.name.localeCompare(b.name));

    const extra: MoveEntry[] = [];
    for (const mv of Object.values(reference.moves)) {
      if (seen.has(mv.id) || mv.category === 'Status' || mv.basePower <= 0) {
        continue;
      }
      extra.push(mv);
    }
    extra.sort((a, b) => a.name.localeCompare(b.name));

    return { popular, learnset, extra };
  }, [reference.learnsets, reference.moves, side.pokemonId, usage]);

  const borderAccent =
    accent === 'indigo'
      ? 'border-indigo-400/25'
      : 'border-rose-400/25';
  const titleAccent =
    accent === 'indigo' ? 'text-indigo-300' : 'text-rose-300';

  const handleSave = () => {
    if (!onSaveToTeam) return;
    onSaveToTeam();
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1800);
  };

  const forcedMegaAbilityName =
    isMegaActive && effective?.abilities['0']
      ? effective.abilities['0']
      : null;

  return (
    <section
      className={`flex flex-col gap-4 rounded-2xl border ${borderAccent} bg-[#0F1420]/90 p-4`}
    >
      {/* Header & Team quick-load pills */}
      <div className="flex flex-col gap-2.5 border-b border-white/[0.07] pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={`text-xs font-semibold uppercase tracking-wider ${titleAccent}`}>
            {title}
          </h3>

          {canSaveToTeam && onSaveToTeam ? (
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-200 transition-colors hover:bg-emerald-500/25 hover:text-white"
            >
              {savedFeedback ? (
                <>
                  <Check className="h-3 w-3" />
                  <span>Aplicado</span>
                </>
              ) : (
                <span>Aplicar al equipo</span>
              )}
            </button>
          ) : null}
        </div>

        {teamMembers && teamMembers.length > 0 && onLoadTeamSlot ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {teamMembers.map((tm, idx) => {
              const { effective: tmForm } = getEffectiveForm(
                reference.pokedex,
                tm.pokemonId,
                tm.itemId
              );
              const isActive = activeTeamSlot === idx;
              return (
                <button
                  key={`${tm.pokemonId}-${idx}`}
                  type="button"
                  title={`Cargar ${tmForm?.name ?? tm.pokemonId}`}
                  onClick={() => onLoadTeamSlot(idx)}
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-all ${
                    isActive
                      ? 'border-indigo-400/70 bg-indigo-500/20 ring-1 ring-indigo-400/40'
                      : 'border-white/[0.08] bg-[#090B10]/80 hover:border-white/[0.25]'
                  }`}
                >
                  <img
                    src={getSpriteUrl(tmForm, tm.pokemonId)}
                    alt={tmForm?.name ?? tm.pokemonId}
                    className="h-7 w-7 object-contain"
                  />
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Species picker + sprite */}
      <div className="flex items-center gap-3">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/[0.08] bg-[#090B10]">
          <img
            src={getSpriteUrl(effective, side.pokemonId)}
            alt={effective?.name ?? side.pokemonId}
            className="h-14 w-14 object-contain"
          />
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-sm font-semibold text-white">
              {effective?.name ?? side.pokemonId}
            </span>
            {usage?.rank != null ? (
              <span className="text-[11px] tabular-nums text-slate-500">
                #{usage.rank}
              </span>
            ) : null}
            {isMegaActive ? <MegaBadge compact /> : null}
            {effective?.types.map((t) => (
              <TypeBadge key={t} type={t} compact />
            ))}
          </div>

          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-[120px_1fr]">
            <input
              type="text"
              value={speciesQuery}
              onChange={(e) => setSpeciesQuery(e.target.value)}
              placeholder="Filtrar..."
              aria-label={`Filtrar Pokémon en ${title}`}
              className="rounded-lg border border-white/[0.1] bg-[#090B10] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-indigo-400/50 focus:outline-none"
            />
            <select
              value={side.pokemonId}
              aria-label={`Seleccionar Pokémon en ${title}`}
              onChange={(e) => {
                setSpeciesQuery('');
                onSelectSpecies(e.target.value);
              }}
              className="min-w-0 rounded-lg border border-white/[0.1] bg-[#090B10] px-2.5 py-1.5 text-xs text-white focus:border-indigo-400/50 focus:outline-none"
            >
              {speciesOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.rank != null ? `#${opt.rank} ` : ''}
                  {opt.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Quick meta presets */}
      {usage && (usage.spreads.length > 0 || usage.natures.length > 0) ? (
        <div className="space-y-2 rounded-xl border border-white/[0.06] bg-[#0B0F19]/60 p-2.5">
          {usage.spreads.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                Spreads:
              </span>
              {usage.spreads.slice(0, 4).map((spread) => (
                <button
                  key={spread.raw}
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      sp: { ...spread.sp },
                    }))
                  }
                  className="rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-[10px] tabular-nums text-slate-300 transition-colors hover:border-indigo-400/40 hover:bg-indigo-500/15 hover:text-white"
                >
                  {spread.raw}{' '}
                  <span className="text-slate-500">{spread.usage}%</span>
                </button>
              ))}
            </div>
          ) : null}

          {natureOptions.popular.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                Naturalezas:
              </span>
              {natureOptions.popular.slice(0, 4).map(({ nature, usage: pct }) => {
                const active = side.natureId === nature.id;
                return (
                  <button
                    key={nature.id}
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({ ...prev, natureId: nature.id }))
                    }
                    className={`rounded-md border px-1.5 py-0.5 text-[10px] tabular-nums transition-colors ${
                      active
                        ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-100'
                        : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-indigo-400/40 hover:text-white'
                    }`}
                  >
                    {nature.name} <span className="text-slate-500">{pct}%</span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Item, Ability, Nature */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
            Objeto
          </label>
          <div className="flex items-center gap-1.5">
            <ItemIcon item={currentItem ?? undefined} />
            <select
              value={side.itemId ?? ''}
              aria-label={`Objeto en ${title}`}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  itemId: e.target.value || null,
                }))
              }
              className="w-full min-w-0 rounded-lg border border-white/[0.1] bg-[#090B10] px-2 py-1.5 text-xs text-white focus:border-indigo-400/50 focus:outline-none"
            >
              <option value="">(Sin objeto)</option>
              {itemOptions.popular.length > 0 ? (
                <optgroup label="Más usados">
                  {itemOptions.popular.map(({ item, usage: pct }) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                      {pct != null ? ` (${pct}%)` : ''}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              <optgroup label="Todos">
                {itemOptions.others.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
            Habilidad
          </label>
          {forcedMegaAbilityName ? (
            <div className="flex h-[30px] items-center rounded-lg border border-purple-400/30 bg-purple-500/10 px-2.5 text-xs font-medium text-purple-200">
              {forcedMegaAbilityName} (Mega)
            </div>
          ) : (
            <select
              value={side.abilityId ?? ''}
              aria-label={`Habilidad en ${title}`}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  abilityId: e.target.value || null,
                }))
              }
              className="w-full min-w-0 rounded-lg border border-white/[0.1] bg-[#090B10] px-2 py-1.5 text-xs text-white focus:border-indigo-400/50 focus:outline-none"
            >
              <option value="">(Sin habilidad)</option>
              {abilityOptions.map((ab) => (
                <option key={ab.id} value={ab.id}>
                  {ab.name}
                  {ab.usage != null ? ` (${ab.usage}%)` : ''}
                </option>
              ))}
            </select>
          )}
        </div>

        <div>
          <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-slate-400">
            Naturaleza
          </label>
          <select
            value={side.natureId ?? ''}
            aria-label={`Naturaleza en ${title}`}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                natureId: e.target.value || null,
              }))
            }
            className="w-full min-w-0 rounded-lg border border-white/[0.1] bg-[#090B10] px-2 py-1.5 text-xs text-white focus:border-indigo-400/50 focus:outline-none"
          >
            <option value="">Neutra</option>
            {natureOptions.popular.length > 0 ? (
              <optgroup label="Más usadas">
                {natureOptions.popular.map(({ nature, usage: pct }) => (
                  <option key={nature.id} value={nature.id}>
                    {nature.name} [{formatNatureEffect(nature)}] ({pct}%)
                  </option>
                ))}
              </optgroup>
            ) : null}
            <optgroup label="Otras">
              {natureOptions.others.map((nature) => (
                <option key={nature.id} value={nature.id}>
                  {nature.name} [{formatNatureEffect(nature)}]
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      </div>

      {/* Stats table */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Stats (Nv. 50)
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                remainingSp === 0
                  ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
                  : 'border-indigo-400/25 bg-indigo-500/10 text-indigo-300'
              }`}
            >
              {usedSp}/{SP_TOTAL_MAX} SP
            </span>
          </div>

          <button
            type="button"
            onClick={() =>
              onChange((prev) => ({
                ...prev,
                sp: { ...EMPTY_SP },
                stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
              }))
            }
            className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] font-medium text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            <span>Limpiar</span>
          </button>
        </div>

        <div className="space-y-1">
          {STAT_META.map(({ key, shortLabel }) => {
            const baseVal = effective?.baseStats[key] ?? 0;
            const spVal = side.sp[key];
            const statVal = finalStats ? finalStats[key] : 0;
            const isPlus =
              currentNature?.plus === key && currentNature.minus !== key;
            const isMinus =
              currentNature?.minus === key && currentNature.plus !== key;
            const isHp = key === 'hp';

            return (
              <div
                key={key}
                className="grid grid-cols-[44px_30px_1fr_44px_52px_38px] items-center gap-2 rounded-lg border border-white/[0.05] bg-[#0B0F19]/60 px-2.5 py-1.5"
              >
                <div className="flex items-center gap-0.5 text-xs font-semibold">
                  <span
                    className={
                      isPlus
                        ? 'text-emerald-300'
                        : isMinus
                        ? 'text-sky-300'
                        : 'text-slate-300'
                    }
                  >
                    {shortLabel}
                  </span>
                  {isPlus ? (
                    <span className="text-[10px] text-emerald-300">+</span>
                  ) : isMinus ? (
                    <span className="text-[10px] text-sky-300">−</span>
                  ) : null}
                </div>

                <span className="text-right text-[10px] tabular-nums text-slate-500">
                  {baseVal}
                </span>

                <input
                  type="range"
                  min={0}
                  max={SP_STAT_MAX}
                  step={1}
                  value={spVal}
                  aria-label={`SP de ${shortLabel} en ${title}`}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      sp: clampSpUpdate(prev.sp, key, Number(e.target.value)),
                    }))
                  }
                  className={`h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/10 ${SLIDER_ACCENT[key]}`}
                />

                <input
                  type="number"
                  min={0}
                  max={SP_STAT_MAX}
                  value={spVal}
                  aria-label={`Valor SP de ${shortLabel} en ${title}`}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      sp: clampSpUpdate(prev.sp, key, Number(e.target.value)),
                    }))
                  }
                  className="w-full rounded-md border border-white/[0.1] bg-[#090B10] px-1 py-0.5 text-center text-[11px] tabular-nums text-white focus:border-indigo-400/50 focus:outline-none"
                />

                {isHp ? (
                  <span className="text-center text-[10px] text-slate-600">—</span>
                ) : (
                  <select
                    value={side.stages[key]}
                    aria-label={`Boost de ${shortLabel} en ${title}`}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        stages: {
                          ...prev.stages,
                          [key]: Number(e.target.value) as StatStage,
                        },
                      }))
                    }
                    className={`rounded-md border px-1 py-0.5 text-center text-[11px] tabular-nums focus:outline-none ${
                      side.stages[key] > 0
                        ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                        : side.stages[key] < 0
                        ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                        : 'border-white/[0.08] bg-[#090B10] text-slate-300'
                    }`}
                  >
                    {STAGE_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st > 0 ? `+${st}` : st}
                      </option>
                    ))}
                  </select>
                )}

                <span className="text-right text-xs font-bold tabular-nums text-white">
                  {statVal}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4 Moves */}
      <div className="space-y-1.5">
        <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Movimientos
        </span>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {[0, 1, 2, 3].map((slotIdx) => {
            const moveId = side.moves[slotIdx] ?? '';
            const selectedMove = moveId ? reference.moves[moveId] : undefined;
            const borderColor = selectedMove
              ? getTypeHex(selectedMove.type)
              : undefined;

            return (
              <select
                key={slotIdx}
                value={moveId}
                aria-label={`Movimiento ${slotIdx + 1} en ${title}`}
                style={borderColor ? { borderColor } : undefined}
                onChange={(e) => {
                  const nextId = e.target.value;
                  onChange((prev) => {
                    const nextMoves: [string, string, string, string] = [
                      ...prev.moves,
                    ];
                    nextMoves[slotIdx] = nextId;
                    return { ...prev, moves: nextMoves };
                  });
                }}
                className={`w-full min-w-0 rounded-xl bg-[#090B10] px-2.5 py-1.5 text-xs text-white focus:outline-none ${
                  borderColor
                    ? 'border-2'
                    : 'border border-white/[0.1]'
                }`}
              >
                <option value="">(Vacío)</option>
                {moveOptions.popular.length > 0 ? (
                  <optgroup label="Más usados">
                    {moveOptions.popular.map(({ move, usage: pct }) => (
                      <option key={move.id} value={move.id}>
                        {move.name} [{move.type} · {formatCategoryShort(move.category)}
                        {move.basePower > 0 ? ` · ${move.basePower}` : ''}] ({pct}%)
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {moveOptions.learnset.length > 0 ? (
                  <optgroup label="Aprendibles">
                    {moveOptions.learnset.map((move) => (
                      <option key={move.id} value={move.id}>
                        {move.name} [{move.type} · {formatCategoryShort(move.category)}
                        {move.basePower > 0 ? ` · ${move.basePower}` : ''}]
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {moveOptions.extra.length > 0 ? (
                  <optgroup label="Otros ofensivos">
                    {moveOptions.extra.map((move) => (
                      <option key={move.id} value={move.id}>
                        {move.name} [{move.type} · {formatCategoryShort(move.category)} · {move.basePower}]
                      </option>
                    ))}
                  </optgroup>
                ) : null}
              </select>
            );
          })}
        </div>
      </div>

      {/* Side condition toggles */}
      <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-3">
        <button
          type="button"
          onClick={() => onChange((prev) => ({ ...prev, reflect: !prev.reflect }))}
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
            side.reflect
              ? 'border-amber-400/45 bg-amber-500/20 text-amber-200'
              : 'border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-white'
          }`}
        >
          <Shield className="h-3 w-3" />
          <span>Reflect</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onChange((prev) => ({ ...prev, lightScreen: !prev.lightScreen }))
          }
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
            side.lightScreen
              ? 'border-sky-400/45 bg-sky-500/20 text-sky-200'
              : 'border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-white'
          }`}
        >
          <ShieldCheck className="h-3 w-3" />
          <span>Light Screen</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onChange((prev) => ({ ...prev, tailwind: !prev.tailwind }))
          }
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
            side.tailwind
              ? 'border-cyan-400/45 bg-cyan-500/20 text-cyan-200'
              : 'border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-white'
          }`}
        >
          <Wind className="h-3 w-3" />
          <span>Tailwind</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onChange((prev) => ({ ...prev, helpingHand: !prev.helpingHand }))
          }
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
            side.helpingHand
              ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200'
              : 'border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-white'
          }`}
        >
          <Users className="h-3 w-3" />
          <span>Helping Hand</span>
        </button>

        <button
          type="button"
          onClick={() => onChange((prev) => ({ ...prev, burned: !prev.burned }))}
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
            side.burned
              ? 'border-orange-400/45 bg-orange-500/20 text-orange-200'
              : 'border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-white'
          }`}
        >
          <Flame className="h-3 w-3" />
          <span>Quemado</span>
        </button>

        <button
          type="button"
          onClick={() => onChange((prev) => ({ ...prev, isCrit: !prev.isCrit }))}
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
            side.isCrit
              ? 'border-rose-400/45 bg-rose-500/20 text-rose-200'
              : 'border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-white'
          }`}
        >
          {side.isCrit ? (
            <Zap className="h-3 w-3" />
          ) : (
            <Sparkles className="h-3 w-3" />
          )}
          <span>Crítico</span>
        </button>
      </div>
    </section>
  );
}
