import { useState } from 'react';
import { ArrowLeft, Calculator, Loader2 } from 'lucide-react';
import { Calc1v1Panel } from '../components/Calc1v1Panel';
import { useFormatData } from '../hooks/useChampionsData';
import type { BattleFormat, ChampionsReferenceData } from '../types/champions';
import type { Team } from '../types/team';

interface Calc1v1PageProps {
  teams: Team[];
  reference: ChampionsReferenceData | null;
  refLoading: boolean;
  refError: string | null;
  onBack: () => void;
}

export function Calc1v1Page({
  teams,
  reference,
  refLoading,
  refError,
  onBack,
}: Calc1v1PageProps) {
  const [format, setFormat] = useState<BattleFormat>('doubles');
  const { formatData, loading: fmtLoading, error: fmtError } = useFormatData(format);

  const isLoading = refLoading || !reference;
  const loadError = refError || fmtError;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-6 space-y-2.5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Volver a Equipos</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-400/25 bg-rose-500/15 text-rose-300">
            <Calculator className="h-4.5 w-4.5" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Calculadora 1 vs 1
            </h1>
            <p className="text-xs text-slate-400">
              Simulá enfrentamientos directos en Nv. 50 con boosts, críticos, clima, campo, pantallas y velocidad.
            </p>
          </div>
        </div>
      </div>

      {loadError ? (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-5 py-4 text-sm text-rose-200">
          Error al cargar los datos de Pokémon Champions: {loadError}
        </div>
      ) : isLoading ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-white/[0.07] bg-[#0F1420]/60 py-20 text-sm text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
          <span>Cargando datos para la calculadora...</span>
        </div>
      ) : (
        <Calc1v1Panel
          format={format}
          reference={reference}
          formatData={fmtLoading ? null : formatData}
          allTeams={teams}
          onFormatChange={setFormat}
        />
      )}
    </main>
  );
}
