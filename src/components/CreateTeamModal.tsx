import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { BattleFormat } from '../types/champions';

interface CreateTeamModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, format: BattleFormat) => void;
}

export function CreateTeamModal({ open, onClose, onCreate }: CreateTeamModalProps) {
  const [name, setName] = useState('');
  const [format, setFormat] = useState<BattleFormat>('doubles');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setFormat('doubles');
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const canSubmit = name.trim().length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onCreate(name.trim(), format);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-team-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#0F1420] p-6 shadow-2xl shadow-black/60"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="create-team-title" className="text-lg font-semibold text-white">
              Nuevo equipo
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Elegí un nombre y el formato competitivo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="team-name-input"
              className="mb-2 block text-xs font-medium uppercase tracking-wider text-slate-300"
            >
              Nombre del equipo
            </label>
            <input
              ref={inputRef}
              id="team-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={48}
              placeholder="Ej: Reg M-D Sun Core"
              className="w-full rounded-xl border border-white/[0.1] bg-[#090B10] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 transition-colors focus:border-indigo-400/60 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium uppercase tracking-wider text-slate-300">
              Formato
            </span>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/[0.08] bg-[#090B10] p-1">
              {(
                [
                  { id: 'doubles', label: 'Dobles' },
                  { id: 'singles', label: 'Individuales' },
                ] as const
              ).map((option) => {
                const active = format === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setFormat(option.id)}
                    className={`rounded-lg py-2 text-sm font-medium transition-all ${
                      active
                        ? 'bg-indigo-500/20 text-indigo-200 ring-1 ring-inset ring-indigo-400/40'
                        : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-white/[0.07] hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="rounded-xl bg-gradient-to-r from-indigo-500 to-blue-500 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-500/20 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
            >
              Crear equipo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
