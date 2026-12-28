import { useState } from 'react';
import { Download, Layers, Plus, Upload } from 'lucide-react';
import { CreateTeamModal } from '../components/CreateTeamModal';
import { ImportExportModal } from '../components/ImportExportModal';
import { TeamListItem } from '../components/TeamListItem';
import type { BattleFormat, ChampionsReferenceData } from '../types/champions';
import type { Team, TeamMember } from '../types/team';
import { exportAllTeamsToJson } from '../utils/importExport';

interface TeamsPageProps {
  teams: Team[];
  reference: ChampionsReferenceData | null;
  onCreateTeam: (name: string, format: BattleFormat) => Team;
  onDeleteTeam: (id: string) => void;
  onSelectTeam: (teamId: string) => void;
  onImportTeam: (name: string, format: BattleFormat, members: TeamMember[]) => void;
  onImportBundle: (teams: Team[]) => void;
}

export function TeamsPage({
  teams,
  reference,
  onCreateTeam,
  onDeleteTeam,
  onSelectTeam,
  onImportTeam,
  onImportBundle,
}: TeamsPageProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);

  const countLabel = teams.length === 1 ? '1 equipo' : `${teams.length} equipos`;

  const handleBackupAll = () => {
    const content = exportAllTeamsToJson(teams);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const date = new Date().toISOString().slice(0, 10);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `champions-equipos-${date}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight text-white">
              Equipos
            </h1>
            <span className="rounded-full border border-white/[0.1] bg-white/[0.05] px-2.5 py-0.5 text-xs font-medium tabular-nums text-slate-300">
              {countLabel}
            </span>
          </div>
          <p className="mt-2 text-sm text-slate-400">
            Armá y organizá tus equipos competitivos para Pokémon Champions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {teams.length > 0 ? (
            <button
              type="button"
              onClick={handleBackupAll}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              <Download className="h-4 w-4 text-emerald-300" />
              <span>Respaldar JSON</span>
            </button>
          ) : null}

          <button
            type="button"
            disabled={!reference}
            onClick={() => setIsImportOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Upload className="h-4 w-4 text-cyan-300" />
            <span>Importar</span>
          </button>

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-blue-500 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 transition-all hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/70"
          >
            <Plus className="h-4 w-4" />
            <span>Nuevo equipo</span>
          </button>
        </div>
      </div>

      <section aria-label="Lista de equipos">
        {teams.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/[0.12] bg-[#0F1420]/60 px-6 py-16 text-center backdrop-blur-sm">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04] text-indigo-300">
              <Layers className="h-6 w-6" />
            </div>
            <h2 className="text-base font-semibold text-white">
              Todavía no tenés equipos
            </h2>
            <p className="mt-1.5 max-w-sm text-sm text-slate-400">
              Creá tu primer equipo para empezar a elegir Pokémon, movimientos y
              distribuciones de SP con los datos reales del juego.
            </p>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="mt-6 inline-flex items-center gap-2 rounded-xl border border-indigo-400/30 bg-indigo-500/15 px-4 py-2 text-sm font-medium text-indigo-200 transition-colors hover:bg-indigo-500/25 hover:text-white"
            >
              <Plus className="h-4 w-4" />
              <span>Crear primer equipo</span>
            </button>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {teams.map((team) => (
              <TeamListItem
                key={team.id}
                team={team}
                pokedex={reference?.pokedex}
                onOpen={(selected) => onSelectTeam(selected.id)}
                onDelete={onDeleteTeam}
              />
            ))}
          </ul>
        )}
      </section>

      <CreateTeamModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onCreate={onCreateTeam}
      />

      <ImportExportModal
        open={isImportOpen}
        reference={reference}
        onClose={() => setIsImportOpen(false)}
        onImportTeam={onImportTeam}
        onImportBundle={onImportBundle}
      />
    </main>
  );
}
