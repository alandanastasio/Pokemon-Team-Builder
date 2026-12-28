import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Gauge,
  Info,
  Shield,
  Swords,
} from 'lucide-react';
import type { ChampionsReferenceData, FormatData } from '../types/champions';
import type { Team } from '../types/team';
import { getSpriteUrl, getTypeHex, TYPE_COLORS } from '../utils/pokemon';
import { analyzeTeam, type DefensiveTypeRow } from '../utils/teamAnalysis';
import { MegaBadge } from './MegaIcon';
import { TypeBadge, TypeIcon } from './TypeBadge';

interface TeamAnalysisPanelProps {
  team: Team;
  reference: ChampionsReferenceData;
  formatData: FormatData | null;
  onEditMember: (slotIndex: number) => void;
}

export function TeamAnalysisPanel({
  team,
  reference,
  formatData,
  onEditMember,
}: TeamAnalysisPanelProps) {
  const [onlyWeaknesses, setOnlyWeaknesses] = useState(false);
  const [sortByRisk, setSortByRisk] = useState(true);

  const analysis = useMemo(
    () => analyzeTeam(team, reference, formatData),
    [team, reference, formatData]
  );

  const visibleDefensiveRows = useMemo(() => {
    let rows = [...analysis.defensiveRows];
    if (onlyWeaknesses) {
      rows = rows.filter((r) => r.weakCount > 0);
    }
    if (sortByRisk) {
      const rankStatus: Record<DefensiveTypeRow['status'], number> = {
        critical: 0,
        warning: 1,
        neutral: 2,
        solid: 3,
      };
      rows.sort(
        (a, b) =>
          rankStatus[a.status] - rankStatus[b.status] ||
          b.weakCount - a.weakCount ||
          b.quadWeakCount - a.quadWeakCount ||
          a.attackType.localeCompare(b.attackType)
      );
    }
    return rows;
  }, [analysis.defensiveRows, onlyWeaknesses, sortByRisk]);

  const weakRowsCount = analysis.defensiveRows.filter((r) => r.weakCount > 0).length;
  const coveredTypesCount = analysis.offensiveRows.filter((r) => r.coverageCount > 0).length;

  const renderMultiplierCell = (mult: number) => {
    if (mult === 0) {
      return (
        <span className="inline-flex min-w-[40px] justify-center rounded-md bg-cyan-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-cyan-200">
          Inm.
        </span>
      );
    }
    if (mult >= 4) {
      return (
        <span className="inline-flex min-w-[40px] justify-center rounded-md bg-rose-500/35 px-1.5 py-0.5 text-[11px] font-bold text-rose-100 ring-1 ring-inset ring-rose-400/40">
          ×4
        </span>
      );
    }
    if (mult >= 2) {
      return (
        <span className="inline-flex min-w-[40px] justify-center rounded-md bg-rose-500/18 px-1.5 py-0.5 text-[11px] font-semibold text-rose-300">
          ×2
        </span>
      );
    }
    if (mult > 1) {
      return (
        <span className="inline-flex min-w-[40px] justify-center rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">
          ×{mult}
        </span>
      );
    }
    if (mult <= 0.25) {
      return (
        <span className="inline-flex min-w-[40px] justify-center rounded-md bg-emerald-500/30 px-1.5 py-0.5 text-[11px] font-bold text-emerald-100">
          ×¼
        </span>
      );
    }
    if (mult < 1) {
      return (
        <span className="inline-flex min-w-[40px] justify-center rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-300">
          ×½
        </span>
      );
    }
    return <span className="text-xs text-slate-600">—</span>;
  };

  if (analysis.members.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/[0.12] bg-[#0F1420]/60 px-6 py-16 text-center text-sm text-slate-400">
        Agregá al menos 1 Pokémon al equipo para ver su análisis defensivo y ofensivo.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Alerts / Diagnostics */}
      {analysis.alerts.length > 0 ? (
        <section className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {analysis.alerts.map((alert) => {
            const style =
              alert.level === 'error'
                ? 'border-rose-500/35 bg-rose-500/10 text-rose-100'
                : alert.level === 'warning'
                ? 'border-amber-400/30 bg-amber-500/10 text-amber-100'
                : alert.level === 'ok'
                ? 'border-emerald-400/25 bg-emerald-500/[0.08] text-emerald-100'
                : 'border-white/[0.09] bg-[#111624]/80 text-slate-200';
            const Icon =
              alert.level === 'error'
                ? AlertCircle
                : alert.level === 'warning'
                ? AlertTriangle
                : alert.level === 'ok'
                ? CheckCircle2
                : Info;

            return (
              <div
                key={alert.id}
                className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${style}`}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div className="font-semibold">{alert.title}</div>
                  <div className="mt-0.5 opacity-80">{alert.detail}</div>
                </div>
              </div>
            );
          })}
        </section>
      ) : null}

      {/* 2. Team Snapshot Cards */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Offensive Balance */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#111624]/90 p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <Swords className="h-4 w-4 text-orange-300" />
            <span>Balance Ofensivo</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-white/[0.06] bg-[#0B0F19]/70 px-3 py-2">
              <span className="block text-[10px] text-slate-500">Físicos</span>
              <span className="text-lg font-bold tabular-nums text-orange-300">
                {analysis.roleCounts.physical}
              </span>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-[#0B0F19]/70 px-3 py-2">
              <span className="block text-[10px] text-slate-500">Especiales</span>
              <span className="text-lg font-bold tabular-nums text-sky-300">
                {analysis.roleCounts.special}
              </span>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-[#0B0F19]/70 px-3 py-2">
              <span className="block text-[10px] text-slate-500">Mixtos</span>
              <span className="text-lg font-bold tabular-nums text-purple-300">
                {analysis.roleCounts.mixed}
              </span>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-[#0B0F19]/70 px-3 py-2">
              <span className="block text-[10px] text-slate-500">Soporte</span>
              <span className="text-lg font-bold tabular-nums text-slate-300">
                {analysis.roleCounts.support}
              </span>
            </div>
          </div>
        </div>

        {/* Utility VGC */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#111624]/90 p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <Shield className="h-4 w-4 text-emerald-300" />
            <span>Utilidad de Equipo</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { label: 'Protect', count: analysis.utility.protect },
                { label: 'Control Vel.', count: analysis.utility.speedControl },
                { label: 'Fake Out', count: analysis.utility.fakeOut },
                { label: 'Redirección', count: analysis.utility.redirection },
                { label: 'Clima / Campo', count: analysis.utility.fieldSetters },
              ] as const
            ).map((u) => (
              <span
                key={u.label}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium ${
                  u.count > 0
                    ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200'
                    : 'border-white/[0.07] bg-white/[0.02] text-slate-500'
                }`}
              >
                <span>{u.label}</span>
                <span className="rounded bg-black/25 px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
                  {u.count}
                </span>
              </span>
            ))}
          </div>
        </div>

        {/* Team Speed Order */}
        <div className="rounded-2xl border border-white/[0.08] bg-[#111624]/90 p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <Gauge className="h-4 w-4 text-pink-300" />
            <span>Orden de Velocidad</span>
          </div>
          <div className="space-y-1.5">
            {analysis.speedOrder.map((m) => (
              <button
                key={`${m.slotIndex}-${m.formId}`}
                type="button"
                onClick={() => onEditMember(m.slotIndex)}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/[0.05] bg-[#0B0F19]/65 px-2.5 py-1.5 text-left transition-colors hover:border-indigo-400/35 hover:bg-white/[0.04]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <img
                    src={getSpriteUrl(reference.pokedex[m.formId], m.formId)}
                    alt={m.name}
                    className="h-6 w-6 shrink-0 object-contain"
                  />
                  <span className="truncate text-xs font-medium text-slate-100">
                    {m.name}
                  </span>
                  {m.hasScarf ? (
                    <span className="rounded bg-amber-500/15 px-1 py-0.5 text-[9px] font-semibold uppercase text-amber-300">
                      Scarf
                    </span>
                  ) : null}
                </div>
                <span className="shrink-0 text-xs font-bold tabular-nums text-white">
                  {m.effectiveSpe}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Defensive Type Matrix */}
      <section className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111624]/90">
        <div className="flex flex-col gap-3 border-b border-white/[0.08] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Matriz Defensiva de Tipos
            </h2>
            <p className="text-xs text-slate-400">
              Multiplicadores reales considerando formas Mega e inmunidades por habilidad.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyWeaknesses((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                onlyWeaknesses
                  ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                  : 'border-white/[0.09] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
              }`}
            >
              {onlyWeaknesses ? `Solo debilidades (${weakRowsCount})` : 'Mostrar todos (18)'}
            </button>
            <button
              type="button"
              onClick={() => setSortByRisk((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                sortByRisk
                  ? 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200'
                  : 'border-white/[0.09] bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
              }`}
            >
              {sortByRisk ? 'Ordenado por riesgo' : 'Orden alfabético'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.07] bg-[#0B0F19]/60 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Tipo atacante</th>
                {analysis.members.map((m) => (
                  <th key={`${m.slotIndex}-${m.formId}`} className="px-2 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => onEditMember(m.slotIndex)}
                      title={`Editar ${m.name}`}
                      className="group inline-flex flex-col items-center gap-1 rounded-lg p-1 transition-colors hover:bg-white/[0.05]"
                    >
                      <img
                        src={getSpriteUrl(reference.pokedex[m.formId], m.formId)}
                        alt={m.name}
                        className="h-9 w-9 object-contain transition-transform group-hover:scale-105"
                      />
                      <span className="max-w-[74px] truncate text-[10px] font-medium normal-case text-slate-300 group-hover:text-white">
                        {m.name}
                      </span>
                    </button>
                  </th>
                ))}
                <th className="px-3 py-3 text-center text-rose-300">Déb.</th>
                <th className="px-4 py-3 text-center text-emerald-300">Res./Inm.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {visibleDefensiveRows.map((row) => (
                <tr
                  key={row.attackType}
                  className={
                    row.status === 'critical'
                      ? 'bg-rose-500/[0.08]'
                      : row.status === 'warning'
                      ? 'bg-amber-500/[0.04]'
                      : 'hover:bg-white/[0.02]'
                  }
                >
                  <td className="px-4 py-2">
                    <TypeBadge type={row.attackType} compact />
                  </td>
                  {row.multipliers.map((mult, idx) => (
                    <td key={idx} className="px-2 py-2 text-center">
                      {renderMultiplierCell(mult)}
                    </td>
                  ))}
                  <td className="px-3 py-2 text-center font-bold tabular-nums text-rose-300">
                    {row.weakCount > 0 ? row.weakCount : <span className="font-normal text-slate-600">0</span>}
                  </td>
                  <td className="px-4 py-2 text-center font-bold tabular-nums text-emerald-300">
                    {row.resistCount + row.immuneCount > 0 ? (
                      row.resistCount + row.immuneCount
                    ) : (
                      <span className="font-normal text-slate-600">0</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. Offensive Coverage */}
      <section className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#111624]/90 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Cobertura Ofensiva (Súper Eficaz)
            </h2>
            <p className="text-xs text-slate-400">
              Tipos a los que al menos un movimiento de tu equipo golpea por ×2 o ×4.
            </p>
          </div>
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
              coveredTypesCount >= 16
                ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200'
                : 'border-amber-400/30 bg-amber-500/15 text-amber-200'
            }`}
          >
            {coveredTypesCount}/18 cubiertos
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
          {analysis.offensiveRows.map((row) => {
            const tStyle = TYPE_COLORS[row.defendType];
            const covered = row.coverageCount > 0;
            const tooltip = covered
              ? row.coveredBy
                  .map((c) => `${c.pokemonName}: ${c.moves.join(', ')}`)
                  .join('\n')
              : 'Sin golpe súper eficaz en tu equipo';

            return (
              <div
                key={row.defendType}
                title={tooltip}
                style={covered ? { borderColor: getTypeHex(row.defendType) } : undefined}
                className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 ${
                  covered
                    ? 'border-2 bg-[#0B0F19]/85'
                    : 'border border-dashed border-amber-400/35 bg-amber-500/[0.05]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <TypeIcon type={row.defendType} className="h-4 w-4" />
                  <span className="truncate text-xs font-medium text-slate-100">
                    {tStyle?.label ?? row.defendType}
                  </span>
                </div>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                    covered
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {row.coverageCount}
                </span>
              </div>
            );
          })}
        </div>

        {analysis.metaUncovered.length > 0 ? (
          <div className="mt-4 border-t border-white/[0.07] pt-3.5">
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              Sin golpe súper eficaz en Top 100
            </h3>
            <div className="flex flex-wrap gap-2">
              {analysis.metaUncovered.map((t) => (
                <div
                  key={t.key}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-400/25 bg-[#0B0F19]/80 px-2.5 py-1.5 text-xs"
                >
                  <img
                    src={getSpriteUrl(reference.pokedex[t.formId], t.formId)}
                    alt={t.name}
                    className="h-6 w-6 object-contain"
                  />
                  <span className="font-medium text-slate-100">{t.name}</span>
                  {t.rank != null ? (
                    <span className="text-[10px] tabular-nums text-slate-500">
                      #{t.rank}
                    </span>
                  ) : null}
                  {t.isMega ? <MegaBadge compact /> : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
