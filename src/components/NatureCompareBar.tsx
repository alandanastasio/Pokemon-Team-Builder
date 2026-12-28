import type { NatureEntry } from '../types/champions';

export interface NatureCompareItem {
  nature: NatureEntry;
  usage: number | null;
  isCurrent: boolean;
  statText: string;
  metricText: string;
  deltaText?: string | null;
  deltaTone?: 'positive' | 'negative' | 'neutral';
}

interface NatureCompareBarProps {
  items: NatureCompareItem[];
  onSelectNature: (natureId: string) => void;
  title?: string;
}

export function NatureCompareBar({
  items,
  onSelectNature,
  title = 'Naturalezas más usadas · tocá para cambiar',
}: NatureCompareBarProps) {
  if (items.length === 0) return null;

  return (
    <div className="space-y-1.5 border-t border-white/[0.06] pt-3">
      <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
        {title}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => {
          const deltaClass =
            item.deltaTone === 'positive'
              ? 'text-emerald-300'
              : item.deltaTone === 'negative'
              ? 'text-rose-300'
              : 'text-slate-400';

          return (
            <button
              key={item.nature.id}
              type="button"
              onClick={() => {
                if (!item.isCurrent) {
                  onSelectNature(item.nature.id);
                }
              }}
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                item.isCurrent
                  ? 'border-indigo-400/50 bg-indigo-500/15 text-white'
                  : 'border-white/[0.08] bg-white/[0.02] text-slate-300 hover:border-white/[0.2] hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold leading-tight">
                    {item.nature.name}
                  </span>
                  {item.usage !== null ? (
                    <span className="text-[10px] tabular-nums text-slate-400">
                      {item.usage}%
                    </span>
                  ) : null}
                  {item.isCurrent ? (
                    <span className="rounded bg-indigo-500/30 px-1 py-0.5 text-[9px] font-semibold uppercase leading-none text-indigo-200">
                      Actual
                    </span>
                  ) : null}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[10px] tabular-nums text-slate-400">
                  <span className="text-slate-200">{item.statText}</span>
                  <span>·</span>
                  <span>{item.metricText}</span>
                  {!item.isCurrent && item.deltaText ? (
                    <span className={`font-semibold ${deltaClass}`}>
                      ({item.deltaText})
                    </span>
                  ) : null}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
