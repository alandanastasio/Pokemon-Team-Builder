import { Calculator, RefreshCw } from 'lucide-react';
import type { ChampionsMetadata } from '../types/champions';

interface HeaderProps {
  metadata: ChampionsMetadata | null;
  onHome?: () => void;
  onOpenCalc?: () => void;
  isCalcOpen?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
}

function PokeballMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="h-5 w-5 text-white"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.9" />
      <path d="M3 12h6m6 0h6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.9" />
    </svg>
  );
}

export function Header({
  metadata,
  onHome,
  onOpenCalc,
  isCalcOpen = false,
  onRefresh,
  refreshing = false,
}: HeaderProps) {
  const speciesCount = metadata?.counts.doublesSpecies ?? metadata?.counts.singlesSpecies;
  const capturedDate = metadata?.source.capturedOn;

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#0B0F19]/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={onHome}
          className="flex shrink-0 items-center gap-3 rounded-xl text-left transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 shadow-lg shadow-indigo-500/20">
            <PokeballMark />
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-base font-semibold tracking-tight text-white">
              Champions
            </span>
            <span className="hidden rounded-md border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-slate-300 sm:inline-block">
              Team Builder
            </span>
          </div>
        </button>

        <div className="flex items-center gap-2">
          {speciesCount ? (
            <div
              className="hidden items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.07] px-3 py-1 text-xs font-medium text-emerald-300 md:flex"
              title={
                capturedDate
                  ? `Datos actualizados al ${capturedDate}`
                  : undefined
              }
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
              <span>
                {speciesCount} Pokémon
                {capturedDate ? ` · ${capturedDate}` : ''}
              </span>
            </div>
          ) : null}

          {onOpenCalc ? (
            <button
              type="button"
              onClick={onOpenCalc}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                isCalcOpen
                  ? 'border-rose-400/50 bg-rose-500/20 text-rose-100'
                  : 'border-white/[0.1] bg-white/[0.04] text-slate-200 hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-white'
              }`}
            >
              <Calculator className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Calculadora 1v1</span>
              <span className="sm:hidden">1v1</span>
            </button>
          ) : null}

          {onRefresh ? (
            <button
              type="button"
              disabled={refreshing}
              onClick={onRefresh}
              title="Descargar los datos y sprites más recientes de la regulación actual"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-indigo-400/40 hover:bg-indigo-500/15 hover:text-white disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-indigo-300' : ''}`} />
              <span>{refreshing ? 'Actualizando...' : 'Actualizar'}</span>
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
