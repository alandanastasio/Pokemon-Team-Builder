import { useEffect, useMemo, useState } from 'react';
import {
  Flame,
  Gauge,
  Heart,
  RotateCcw,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Swords,
  X,
} from 'lucide-react';
import type {
  BattleFormat,
  ChampionsReferenceData,
  FormatData,
  ItemEntry,
  MoveEntry,
  NatureEntry,
} from '../types/champions';
import type { TeamMember } from '../types/team';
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
import { DefenseDetailsPanel } from './DefenseDetailsPanel';
import { HpDetailsPanel } from './HpDetailsPanel';
import { ItemIcon } from './ItemIcon';
import { MegaBadge } from './MegaIcon';
import { OffenseDetailsPanel } from './OffenseDetailsPanel';
import { SpeedDetailsPanel } from './SpeedDetailsPanel';
import { SpQuickSidebar } from './SpQuickSidebar';
import { TypeBadge } from './TypeBadge';

interface MemberEditorModalProps {
  open: boolean;
  format: BattleFormat;
  member: TeamMember | null;
  reference: ChampionsReferenceData;
  formatData: FormatData | null;
  onChange: (updater: (prev: TeamMember) => TeamMember) => void;
  onClose: () => void;
}

export function MemberEditorModal({
  open,
  format,
  member,
  reference,
  formatData,
  onChange,
  onClose,
}: MemberEditorModalProps) {
  const [activeTab, setActiveTab] = useState<
    'general' | 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'speed'
  >('general');

  useEffect(() => {
    if (!open) return;
    setActiveTab('general');
  }, [open, member?.pokemonId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const pokemonId = member?.pokemonId ?? '';
  const usage = formatData?.pokemon[pokemonId];
  const baseDex = reference.pokedex[pokemonId];

  const { itemOptions, topItemIds } = useMemo(() => {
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
    return { itemOptions: { popular, others }, topItemIds: seen };
  }, [reference.items, usage]);

  const abilityOptions = useMemo(() => {
    if (!baseDex) return [];
    const usageMap = new Map((usage?.abilities ?? []).map((a) => [a.id, a.usage]));
    const seen = new Set<string>();
    const list: Array<{ id: string; name: string; shortDesc: string; usage?: number }> = [];

    for (const abName of Object.values(baseDex.abilities)) {
      const id = toId(abName);
      if (seen.has(id)) continue;
      seen.add(id);
      const entry = reference.abilities[id];
      list.push({
        id,
        name: entry?.name ?? abName,
        shortDesc: entry?.shortDesc ?? '',
        usage: usageMap.get(id),
      });
    }
    for (const u of usage?.abilities ?? []) {
      if (seen.has(u.id)) continue;
      seen.add(u.id);
      const entry = reference.abilities[u.id];
      list.push({
        id: u.id,
        name: entry?.name ?? u.name,
        shortDesc: entry?.shortDesc ?? '',
        usage: u.usage,
      });
    }
    return list.sort((a, b) => (b.usage ?? -1) - (a.usage ?? -1));
  }, [baseDex, reference.abilities, usage]);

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
    const learnsetIds = reference.learnsets[pokemonId]?.moves ?? [];
    const others = learnsetIds
      .filter((id) => !seen.has(id) && reference.moves[id])
      .map((id) => reference.moves[id])
      .sort((a, b) => a.name.localeCompare(b.name));
    return { popular, others };
  }, [pokemonId, reference.learnsets, reference.moves, usage]);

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
      .filter((n) => !seen.has(n.id))
      .sort((a, b) => a.name.localeCompare(b.name));
    return { popular, others };
  }, [reference.natures, usage]);

  if (!open || !member || !baseDex) return null;

  const { effective, isMegaActive } = getEffectiveForm(
    reference.pokedex,
    member.pokemonId,
    member.itemId
  );
  const currentItem = member.itemId ? reference.items[member.itemId] : undefined;
  const currentNature = member.natureId ? reference.natures[member.natureId] : null;
  const finalStats = effective
    ? calculateLevel50Stats(effective.baseStats, member.sp, currentNature)
    : null;
  const usedSp = totalSp(member.sp);
  const remainingSp = SP_TOTAL_MAX - usedSp;
  const megaItemIds = new Set(baseDex.megaForms.map((m) => m.itemId));

  const formatMoveOptionLabel = (mv: MoveEntry, pct?: number) => {
    const pwr = mv.basePower > 0 ? ` · ${mv.basePower} BP` : ` · ${formatCategoryShort(mv.category)}`;
    const usageSuffix = pct != null ? ` (${pct}%)` : '';
    return `${mv.name} [${mv.type}${pwr}]${usageSuffix}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-editor-title"
    >
      <div
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0F1420] shadow-2xl shadow-black/70 transition-all ${
          activeTab !== 'general' ? 'max-w-7xl' : 'max-w-3xl'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with live form preview */}
        <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3.5">
            <img
              src={getSpriteUrl(effective, member.pokemonId)}
              alt={effective?.name ?? baseDex.name}
              className="h-14 w-14 shrink-0 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]"
            />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="member-editor-title"
                  className="truncate text-lg font-semibold text-white"
                >
                  {effective?.name ?? baseDex.name}
                </h2>
                {isMegaActive ? <MegaBadge /> : null}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(effective?.types ?? baseDex.types).map((t) => (
                  <TypeBadge key={t} type={t} compact />
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar editor"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto whitespace-nowrap border-b border-white/[0.08] bg-[#0B0F19]/60 px-5 pt-2.5 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 pb-2.5 text-xs font-medium transition-colors ${
              activeTab === 'general'
                ? 'border-indigo-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Configuración</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('hp')}
            className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 pb-2.5 text-xs font-medium transition-colors ${
              activeTab === 'hp'
                ? 'border-emerald-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Heart className="h-3.5 w-3.5" />
            <span>HP</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('atk')}
            className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 pb-2.5 text-xs font-medium transition-colors ${
              activeTab === 'atk'
                ? 'border-orange-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Swords className="h-3.5 w-3.5" />
            <span>Atk</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('def')}
            className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 pb-2.5 text-xs font-medium transition-colors ${
              activeTab === 'def'
                ? 'border-amber-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            <span>Def</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('spa')}
            className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 pb-2.5 text-xs font-medium transition-colors ${
              activeTab === 'spa'
                ? 'border-sky-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            <span>SpA</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('spd')}
            className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 pb-2.5 text-xs font-medium transition-colors ${
              activeTab === 'spd'
                ? 'border-indigo-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>SpD</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('speed')}
            className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 pb-2.5 text-xs font-medium transition-colors ${
              activeTab === 'speed'
                ? 'border-pink-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Gauge className="h-3.5 w-3.5" />
            <span>Vel</span>
          </button>
        </div>

        {/* Body */}
        {activeTab !== 'general' ? (
          <div className="flex flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
            <div className="min-w-0 flex-1 px-5 py-5 sm:px-6 lg:overflow-y-auto">
              {activeTab === 'hp' ? (
                <HpDetailsPanel
                  key={member.pokemonId}
                  member={member}
                  reference={reference}
                  formatData={formatData}
                  onChange={onChange}
                />
              ) : activeTab === 'atk' || activeTab === 'spa' ? (
                <OffenseDetailsPanel
                  key={`${member.pokemonId}:${activeTab}`}
                  statKey={activeTab}
                  format={format}
                  member={member}
                  reference={reference}
                  formatData={formatData}
                  onChange={onChange}
                />
              ) : activeTab === 'def' || activeTab === 'spd' ? (
                <DefenseDetailsPanel
                  key={`${member.pokemonId}:${activeTab}`}
                  statKey={activeTab}
                  format={format}
                  member={member}
                  reference={reference}
                  formatData={formatData}
                  onChange={onChange}
                />
              ) : (
                <SpeedDetailsPanel
                  key={member.pokemonId}
                  member={member}
                  reference={reference}
                  formatData={formatData}
                  onChange={onChange}
                />
              )}
            </div>

            <SpQuickSidebar
              member={member}
              effectiveStats={finalStats}
              nature={currentNature}
              natures={reference.natures}
              popularNatureIds={natureOptions.popular.map((p) => p.nature.id)}
              activeStatKey={activeTab === 'speed' ? 'spe' : activeTab}
              onSelectStatTab={(key) => {
                if (key === 'hp') setActiveTab('hp');
                else if (key === 'atk') setActiveTab('atk');
                else if (key === 'def') setActiveTab('def');
                else if (key === 'spa') setActiveTab('spa');
                else if (key === 'spd') setActiveTab('spd');
                else if (key === 'spe') setActiveTab('speed');
              }}
              onChange={onChange}
            />
          </div>
        ) : (
        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Item & Ability */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="editor-item"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-300"
              >
                Objeto
              </label>
              <div className="flex items-center gap-2">
                <ItemIcon item={currentItem} />
                <select
                  id="editor-item"
                  value={member.itemId ?? ''}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      itemId: e.target.value || null,
                    }))
                  }
                  className="w-full rounded-xl border border-white/[0.1] bg-[#090B10] px-3 py-2 text-sm text-white focus:border-indigo-400/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="">Sin objeto</option>
                  {itemOptions.popular.length > 0 ? (
                    <optgroup label="Más usados">
                      {itemOptions.popular.map(({ item, usage: pct }) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                          {megaItemIds.has(item.id) ? ' ★ Mega' : ''}
                          {pct != null ? ` (${pct}%)` : ''}
                        </option>
                      ))}
                    </optgroup>
                  ) : null}
                  {baseDex.megaForms.some((m) => !topItemIds.has(m.itemId)) ? (
                    <optgroup label="Megapiedras">
                      {baseDex.megaForms
                        .filter((m) => !topItemIds.has(m.itemId))
                        .map((m) => (
                          <option key={m.itemId} value={m.itemId}>
                            {m.itemName} ★ Mega
                          </option>
                        ))}
                    </optgroup>
                  ) : null}
                  <optgroup label="Todos los objetos">
                    {itemOptions.others.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.name}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
              {currentItem?.shortDesc ? (
                <p className="mt-1.5 text-[11px] text-slate-400">
                  {currentItem.shortDesc}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="editor-ability"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-300"
              >
                Habilidad
              </label>
              <select
                id="editor-ability"
                value={member.abilityId ?? ''}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    abilityId: e.target.value || null,
                  }))
                }
                className="w-full rounded-xl border border-white/[0.1] bg-[#090B10] px-3 py-2 text-sm text-white focus:border-indigo-400/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                {abilityOptions.map((ab) => (
                  <option key={ab.id} value={ab.id}>
                    {ab.name}
                    {ab.usage != null ? ` (${ab.usage}%)` : ''}
                  </option>
                ))}
              </select>
              {isMegaActive && effective?.abilities['0'] ? (
                <p className="mt-1.5 text-[11px] text-fuchsia-300">
                  Al megaevolucionar: {effective.abilities['0']}
                </p>
              ) : member.abilityId && reference.abilities[member.abilityId]?.shortDesc ? (
                <p className="mt-1.5 text-[11px] text-slate-400">
                  {reference.abilities[member.abilityId].shortDesc}
                </p>
              ) : null}
            </div>
          </div>

          {/* Moves */}
          <div>
            <span className="mb-2 block text-xs font-medium uppercase tracking-wider text-slate-300">
              Movimientos (4)
            </span>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {[0, 1, 2, 3].map((slotIdx) => {
                const currentVal = member.moves[slotIdx] ?? '';
                const selectedMove = currentVal ? reference.moves[currentVal] : undefined;
                const moveBorderClass = selectedMove
                  ? 'border-2'
                  : 'border-2 border-dashed border-white/[0.12] focus:border-indigo-400/60';
                const otherSelected = new Set(
                  member.moves.filter((m, idx) => idx !== slotIdx && Boolean(m))
                );

                return (
                  <select
                    key={slotIdx}
                    value={currentVal}
                    aria-label={`Movimiento ${slotIdx + 1}`}
                    onChange={(e) => {
                      const nextMove = e.target.value;
                      onChange((prev) => {
                        const nextMoves = [...prev.moves];
                        while (nextMoves.length < 4) nextMoves.push('');
                        nextMoves[slotIdx] = nextMove;
                        return { ...prev, moves: nextMoves };
                      });
                    }}
                    style={
                      selectedMove
                        ? { borderColor: getTypeHex(selectedMove.type) }
                        : undefined
                    }
                    className={`w-full rounded-xl ${moveBorderClass} bg-[#090B10] px-3 py-2 text-sm text-white transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/20`}
                  >
                    <option value="">— Slot {slotIdx + 1} vacío —</option>
                    {moveOptions.popular.length > 0 ? (
                      <optgroup label="Más usados">
                        {moveOptions.popular.map(({ move, usage: pct }) => (
                          <option
                            key={move.id}
                            value={move.id}
                            disabled={otherSelected.has(move.id)}
                          >
                            {formatMoveOptionLabel(move, pct)}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                    <optgroup label="Otros aprendibles">
                      {moveOptions.others.map((mv) => (
                        <option
                          key={mv.id}
                          value={mv.id}
                          disabled={otherSelected.has(mv.id)}
                        >
                          {formatMoveOptionLabel(mv)}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                );
              })}
            </div>
          </div>

          {/* Nature */}
          <div>
            <label
              htmlFor="editor-nature"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-300"
            >
              Naturaleza
            </label>
            <select
              id="editor-nature"
              value={member.natureId ?? 'hardy'}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  natureId: e.target.value || 'hardy',
                }))
              }
              className="w-full rounded-xl border border-white/[0.1] bg-[#090B10] px-3 py-2 text-sm text-white focus:border-indigo-400/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 sm:max-w-sm"
            >
              {natureOptions.popular.length > 0 ? (
                <optgroup label="Más usadas">
                  {natureOptions.popular.map(({ nature, usage: pct }) => (
                    <option key={nature.id} value={nature.id}>
                      {nature.name} ({formatNatureEffect(nature)}) · {pct}%
                    </option>
                  ))}
                </optgroup>
              ) : null}
              <optgroup label="Todas las naturalezas">
                {natureOptions.others.map((nat) => (
                  <option key={nat.id} value={nat.id}>
                    {nat.name} ({formatNatureEffect(nat)})
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          {/* SP Distribution */}
          <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#0B0F19]/80 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-300">
                  Puntos de Estadística (SP)
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                    remainingSp === 0
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-indigo-500/15 text-indigo-300'
                  }`}
                >
                  {usedSp}/{SP_TOTAL_MAX} · Restan {remainingSp}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onChange((prev) => ({ ...prev, sp: { ...EMPTY_SP } }))}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                Limpiar SP
              </button>
            </div>

            {usage && usage.spreads.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {usage.spreads.slice(0, 6).map((spread) => (
                  <button
                    key={spread.raw}
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        sp: { ...spread.sp },
                      }))
                    }
                    className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium tabular-nums text-slate-300 transition-colors hover:border-indigo-400/40 hover:bg-indigo-500/15 hover:text-indigo-200"
                  >
                    {spread.raw}{' '}
                    <span className="text-slate-500">· {spread.usage}%</span>
                  </button>
                ))}
              </div>
            ) : null}

            <div className="space-y-2.5 pt-1">
              {STAT_META.map(({ key, shortLabel }) => {
                const spVal = member.sp[key];
                const statVal = finalStats ? finalStats[key] : 0;
                const isPlus = currentNature?.plus === key && currentNature.minus !== key;
                const isMinus = currentNature?.minus === key && currentNature.plus !== key;

                return (
                  <div
                    key={key}
                    className="grid grid-cols-[62px_1fr_56px_42px_84px] items-center gap-3"
                  >
                    <div className="flex items-center gap-1 text-xs">
                      <span
                        className={`font-medium ${
                          isPlus
                            ? 'text-emerald-300'
                            : isMinus
                            ? 'text-sky-300'
                            : 'text-slate-300'
                        }`}
                      >
                        {shortLabel}
                      </span>
                      {isPlus ? (
                        <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-emerald-500/20 text-[11px] font-bold leading-none text-emerald-300">
                          +
                        </span>
                      ) : isMinus ? (
                        <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-sky-500/20 text-[11px] font-bold leading-none text-sky-300">
                          −
                        </span>
                      ) : null}
                    </div>

                    <input
                      type="range"
                      min={0}
                      max={SP_STAT_MAX}
                      step={1}
                      value={spVal}
                      aria-label={`SP de ${shortLabel}`}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onChange((prev) => ({
                          ...prev,
                          sp: clampSpUpdate(prev.sp, key, val),
                        }));
                      }}
                      className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/10 accent-indigo-500"
                    />

                    <input
                      type="number"
                      min={0}
                      max={SP_STAT_MAX}
                      value={spVal}
                      aria-label={`Valor numérico SP de ${shortLabel}`}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onChange((prev) => ({
                          ...prev,
                          sp: clampSpUpdate(prev.sp, key, val),
                        }));
                      }}
                      className="w-full rounded-lg border border-white/[0.1] bg-[#090B10] px-2 py-1 text-center text-xs tabular-nums text-white focus:border-indigo-400/60 focus:outline-none"
                    />

                    <span className="text-right text-sm font-semibold tabular-nums text-white">
                      {statVal}
                    </span>

                    {key === 'hp' ? (
                      <button
                        type="button"
                        onClick={() => setActiveTab('hp')}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-200 transition-colors hover:bg-emerald-500/20 hover:text-white"
                      >
                        <Heart className="h-3 w-3" />
                        Detalles
                      </button>
                    ) : key === 'atk' ? (
                      <button
                        type="button"
                        onClick={() => setActiveTab('atk')}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-orange-400/30 bg-orange-500/10 px-2 py-1 text-[11px] font-medium text-orange-200 transition-colors hover:bg-orange-500/20 hover:text-white"
                      >
                        <Swords className="h-3 w-3" />
                        Detalles
                      </button>
                    ) : key === 'def' ? (
                      <button
                        type="button"
                        onClick={() => setActiveTab('def')}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-200 transition-colors hover:bg-amber-500/20 hover:text-white"
                      >
                        <Shield className="h-3 w-3" />
                        Detalles
                      </button>
                    ) : key === 'spa' ? (
                      <button
                        type="button"
                        onClick={() => setActiveTab('spa')}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-sky-400/30 bg-sky-500/10 px-2 py-1 text-[11px] font-medium text-sky-200 transition-colors hover:bg-sky-500/20 hover:text-white"
                      >
                        <Flame className="h-3 w-3" />
                        Detalles
                      </button>
                    ) : key === 'spd' ? (
                      <button
                        type="button"
                        onClick={() => setActiveTab('spd')}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-indigo-400/30 bg-indigo-500/10 px-2 py-1 text-[11px] font-medium text-indigo-200 transition-colors hover:bg-indigo-500/20 hover:text-white"
                      >
                        <ShieldCheck className="h-3 w-3" />
                        Detalles
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveTab('speed')}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-pink-400/30 bg-pink-500/10 px-2 py-1 text-[11px] font-medium text-pink-200 transition-colors hover:bg-pink-500/20 hover:text-white"
                      >
                        <Gauge className="h-3 w-3" />
                        Detalles
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-white/[0.08] bg-[#0B0F19]/60 px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-gradient-to-r from-indigo-500 to-blue-500 px-5 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-500/20 transition-all hover:brightness-110"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}
