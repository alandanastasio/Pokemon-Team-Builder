import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { Header } from './components/Header';
import { refreshChampionsData, useReferenceData } from './hooks/useChampionsData';
import { useTeams } from './hooks/useTeams';
import { Calc1v1Page } from './pages/Calc1v1Page';
import { TeamEditorPage } from './pages/TeamEditorPage';
import { TeamsPage } from './pages/TeamsPage';

interface RefreshNotice {
  type: 'success' | 'error';
  message: string;
}

export function App() {
  const { metadata, reference, loading: refLoading, error: refError } = useReferenceData();
  const {
    teams,
    createTeam,
    deleteTeam,
    renameTeam,
    addMember,
    updateMember,
    removeMember,
    replaceMembers,
    importTeam,
    importTeamsBundle,
  } = useTeams();
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [isStandaloneCalc, setIsStandaloneCalc] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<RefreshNotice | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    setNotice(null);
    const result = await refreshChampionsData();
    setRefreshing(false);

    if (result.ok) {
      const count =
        result.metadata?.counts.doublesSpecies ??
        result.metadata?.counts.singlesSpecies;
      const added = result.metadata?.lastRefreshDiff?.added.length ?? 0;
      const removed = result.metadata?.lastRefreshDiff?.removed.length ?? 0;
      const diffText =
        added > 0 || removed > 0
          ? ` (+${added} nuevos / −${removed} salieron)`
          : ' (sin cambios de plantel)';
      setNotice({
        type: 'success',
        message: `Datos actualizados${count ? ` · ${count} Pokémon` : ''}${diffText}.`,
      });
    } else {
      setNotice({
        type: 'error',
        message: result.error ?? 'No se pudieron actualizar los datos.',
      });
    }
  };

  const selectedTeam = selectedTeamId
    ? (teams.find((t) => t.id === selectedTeamId) ?? null)
    : null;

  return (
    <div className="flex min-h-screen flex-col text-slate-100">
      <Header
        metadata={metadata}
        onHome={() => {
          setSelectedTeamId(null);
          setIsStandaloneCalc(false);
        }}
        isCalcOpen={isStandaloneCalc}
        onOpenCalc={() => {
          setSelectedTeamId(null);
          setIsStandaloneCalc(true);
        }}
        onRefresh={handleRefresh}
        refreshing={refreshing}
      />

      {notice ? (
        <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6">
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm ${
              notice.type === 'success'
                ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-400/25 bg-rose-500/10 text-rose-200'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {notice.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{notice.message}</span>
            </span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Cerrar notificación"
              className="rounded-lg p-1 opacity-70 transition-opacity hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      {isStandaloneCalc ? (
        <Calc1v1Page
          teams={teams}
          reference={reference}
          refLoading={refLoading}
          refError={refError}
          onBack={() => setIsStandaloneCalc(false)}
        />
      ) : selectedTeam ? (
        <TeamEditorPage
          team={selectedTeam}
          reference={reference}
          refLoading={refLoading}
          refError={refError}
          onBack={() => setSelectedTeamId(null)}
          onRename={renameTeam}
          onAddMember={addMember}
          onUpdateMember={updateMember}
          onRemoveMember={removeMember}
          onReplaceMembers={replaceMembers}
        />
      ) : (
        <TeamsPage
          teams={teams}
          reference={reference}
          onCreateTeam={createTeam}
          onDeleteTeam={(id) => {
            if (selectedTeamId === id) setSelectedTeamId(null);
            deleteTeam(id);
          }}
          onSelectTeam={(id) => {
            setIsStandaloneCalc(false);
            setSelectedTeamId(id);
          }}
          onImportTeam={importTeam}
          onImportBundle={importTeamsBundle}
        />
      )}
    </div>
  );
}
