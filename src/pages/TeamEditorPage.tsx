import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BarChart3,
  Calculator,
  Check,
  LayoutGrid,
  Loader2,
  Pencil,
  Plus,
  Users,
} from 'lucide-react';
import { Calc1v1Panel } from '../components/Calc1v1Panel';
import { ImportExportModal } from '../components/ImportExportModal';
import { MemberEditorModal } from '../components/MemberEditorModal';
import { PokemonPickerModal } from '../components/PokemonPickerModal';
import { TeamAnalysisPanel } from '../components/TeamAnalysisPanel';
import { TeammateSuggestionsPanel } from '../components/TeammateSuggestionsPanel';
import { TeamMemberCard } from '../components/TeamMemberCard';
import { useFormatData } from '../hooks/useChampionsData';
import type { ChampionsReferenceData } from '../types/champions';
import type { Team, TeamMember } from '../types/team';
import { buildDefaultMember } from '../utils/pokemon';
import { analyzeTeam } from '../utils/teamAnalysis';
import { computeTeammateSuggestions } from '../utils/teammates';

interface TeamEditorPageProps {
  team: Team;
  reference: ChampionsReferenceData | null;
  refLoading: boolean;
  refError: string | null;
  onBack: () => void;
  onRename: (teamId: string, name: string) => void;
  onAddMember: (teamId: string, member: TeamMember) => void;
  onUpdateMember: (
    teamId: string,
    slotIndex: number,
    updater: (member: TeamMember) => TeamMember
  ) => void;
  onRemoveMember: (teamId: string, slotIndex: number) => void;
  onReplaceMembers: (teamId: string, members: TeamMember[]) => void;
}

const MAX_TEAM_SIZE = 6;

export function TeamEditorPage({
  team,
  reference,
  refLoading,
  refError,
  onBack,
  onRename,
  onAddMember,
  onUpdateMember,
  onRemoveMember,
  onReplaceMembers,
}: TeamEditorPageProps) {
  const { formatData, loading: fmtLoading, error: fmtError } = useFormatData(team.format);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isImportExportOpen, setIsImportExportOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [activeView, setActiveView] = useState<'roster' | 'suggestions' | 'analysis' | 'calc'>('roster');
  const [isRenaming, setIsRenaming] = useState(false);
  const [draftName, setDraftName] = useState(team.name);

  const quickAnalysis = useMemo(() => {
    if (!reference || team.members.length === 0) return null;
    return analyzeTeam(team, reference, formatData);
  }, [team, reference, formatData]);

  const pickerSuggestions = useMemo(() => {
    if (!reference || team.members.length === 0) return [];
    return computeTeammateSuggestions(team, reference, formatData, 'balanced').slice(0, 6);
  }, [team, reference, formatData]);

  const existingIds = useMemo(
    () => new Set(team.members.map((m) => m.pokemonId)),
    [team.members]
  );

  const isDoubles = team.format === 'doubles';
  const isFull = team.members.length >= MAX_TEAM_SIZE;
  const isLoading = refLoading || fmtLoading || !reference;
  const loadError = refError || fmtError;

  const handleSelectPokemon = (pokemonId: string) => {
    if (!reference) return;
    const member = buildDefaultMember(pokemonId, reference, formatData);
    onAddMember(team.id, member);
  };

  const commitRename = () => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== team.name) {
      onRename(team.id, trimmed);
    } else {
      setDraftName(team.name);
    }
    setIsRenaming(false);
  };

  const editingMember =
    editingIndex !== null && editingIndex < team.members.length
      ? team.members[editingIndex]
      : null;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Top Bar */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Volver a Equipos</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            {isRenaming ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  commitRename();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  autoFocus
                  maxLength={48}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onBlur={commitRename}
                  className="rounded-lg border border-indigo-400/50 bg-[#090B10] px-2.5 py-1 text-2xl font-semibold tracking-tight text-white focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Guardar nombre"
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/30"
                >
                  <Check className="h-4 w-4" />
                </button>
              </form>
            ) : (
              <>
                <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  {team.name}
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(team.name);
                    setIsRenaming(true);
                  }}
                  aria-label="Renombrar equipo"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-white/[0.06] hover:text-slate-200"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </>
            )}

            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                isDoubles
                  ? 'border-cyan-400/25 bg-cyan-400/10 text-cyan-300'
                  : 'border-violet-400/25 bg-violet-400/10 text-violet-300'
              }`}
            >
              {isDoubles ? 'Dobles' : 'Individuales'}
            </span>

            <span className="rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-0.5 text-xs font-medium tabular-nums text-slate-300">
              {team.members.length}/{MAX_TEAM_SIZE} Pokémon
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => setIsImportExportOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ArrowLeftRight className="h-4 w-4 text-cyan-300" />
            <span>Importar / Exportar</span>
          </button>

          <button
            type="button"
            disabled={isFull || isLoading}
            onClick={() => setIsPickerOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-blue-500 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
          >
            <Plus className="h-4 w-4" />
            <span>{isFull ? 'Equipo completo' : 'Agregar Pokémon'}</span>
          </button>
        </div>
      </div>

      {/* View Switcher */}
      {!isLoading && !loadError && team.members.length > 0 ? (
        <div className="mb-6 flex items-center gap-1 border-b border-white/[0.08]">
          <button
            type="button"
            onClick={() => setActiveView('roster')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 pb-3 text-sm font-medium transition-colors ${
              activeView === 'roster'
                ? 'border-indigo-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
            <span>Pokémon ({team.members.length}/{MAX_TEAM_SIZE})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('suggestions')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 pb-3 text-sm font-medium transition-colors ${
              activeView === 'suggestions'
                ? 'border-emerald-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Sugerencias</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('analysis')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 pb-3 text-sm font-medium transition-colors ${
              activeView === 'analysis'
                ? 'border-cyan-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span>Análisis de equipo</span>
            {quickAnalysis?.hasError ? (
              <span className="h-2 w-2 rounded-full bg-rose-400" title="Cláusula de objeto violada" />
            ) : quickAnalysis?.hasCriticalWeakness ? (
              <span className="h-2 w-2 rounded-full bg-amber-400" title="Debilidad crítica detectada" />
            ) : null}
          </button>
          <button
            type="button"
            onClick={() => setActiveView('calc')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 pb-3 text-sm font-medium transition-colors ${
              activeView === 'calc'
                ? 'border-rose-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Calculator className="h-4 w-4" />
            <span>Calculadora 1v1</span>
          </button>
        </div>
      ) : null}

      {/* Content */}
      {loadError ? (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-5 py-4 text-sm text-rose-200">
          Error al cargar los datos de Pokémon Champions: {loadError}
        </div>
      ) : isLoading ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-white/[0.07] bg-[#0F1420]/60 py-20 text-sm text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
          <span>Cargando datos y ranking de uso...</span>
        </div>
      ) : team.members.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.12] bg-[#0F1420]/60 px-6 py-20 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04] text-indigo-300">
            <Plus className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-white">
            Este equipo está vacío
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-slate-400">
            Agregá hasta 6 Pokémon desde la tabla ordenada por uso para ver sus
            movimientos, habilidad, objeto y stats con SP y naturaleza.
          </p>
          <button
            type="button"
            onClick={() => setIsPickerOpen(true)}
            className="mt-6 inline-flex items-center gap-2 rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-4 py-2 text-sm font-medium text-indigo-200 transition-colors hover:bg-indigo-500/25 hover:text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Agregar primer Pokémon</span>
          </button>
        </div>
      ) : activeView === 'suggestions' ? (
        <TeammateSuggestionsPanel
          team={team}
          reference={reference}
          formatData={formatData}
          isFull={isFull}
          onAddPokemon={handleSelectPokemon}
        />
      ) : activeView === 'analysis' ? (
        <TeamAnalysisPanel
          team={team}
          reference={reference}
          formatData={formatData}
          onEditMember={(idx) => setEditingIndex(idx)}
        />
      ) : activeView === 'calc' ? (
        <Calc1v1Panel
          format={team.format}
          reference={reference}
          formatData={formatData}
          team={team}
          onApplyToTeamSlot={(slotIdx, updater) =>
            onUpdateMember(team.id, slotIdx, updater)
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {team.members.map((member, idx) => (
            <TeamMemberCard
              key={member.pokemonId}
              member={member}
              format={team.format}
              reference={reference}
              formatData={formatData}
              onEdit={() => setEditingIndex(idx)}
              onRemove={() => {
                if (editingIndex === idx) setEditingIndex(null);
                onRemoveMember(team.id, idx);
              }}
            />
          ))}

          {!isFull ? (
            <button
              type="button"
              onClick={() => setIsPickerOpen(true)}
              className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/[0.12] bg-[#0F1420]/40 p-6 text-slate-400 transition-all hover:border-indigo-400/40 hover:bg-indigo-500/[0.06] hover:text-indigo-200"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.1] bg-white/[0.03]">
                <Plus className="h-5 w-5" />
              </span>
              <span className="text-sm font-medium">Agregar Pokémon</span>
              <span className="text-xs text-slate-500">
                {MAX_TEAM_SIZE - team.members.length}{' '}
                {MAX_TEAM_SIZE - team.members.length === 1
                  ? 'slot libre'
                  : 'slots libres'}
              </span>
            </button>
          ) : null}
        </div>
      )}

      {/* Modals */}
      {reference ? (
        <>
          <PokemonPickerModal
            open={isPickerOpen}
            format={team.format}
            formatData={formatData}
            pokedex={reference.pokedex}
            existingIds={existingIds}
            suggestions={pickerSuggestions}
            onClose={() => setIsPickerOpen(false)}
            onSelect={handleSelectPokemon}
          />

          <MemberEditorModal
            open={editingMember !== null}
            format={team.format}
            member={editingMember}
            reference={reference}
            formatData={formatData}
            onClose={() => setEditingIndex(null)}
            onChange={(updater) => {
              if (editingIndex === null) return;
              onUpdateMember(team.id, editingIndex, updater);
            }}
          />

          <ImportExportModal
            open={isImportExportOpen}
            team={team}
            reference={reference}
            onClose={() => setIsImportExportOpen(false)}
            onReplaceMembers={(members) => {
              setEditingIndex(null);
              onReplaceMembers(team.id, members);
            }}
          />
        </>
      ) : null}
    </main>
  );
}
