interface MegaIconProps {
  className?: string;
}

/**
 * Official Mega Evolution symbol asset (stored locally at /mega-symbol.png).
 */
export function MegaIcon({ className = 'h-4 w-3.5' }: MegaIconProps) {
  return (
    <img
      src="/mega-symbol.png"
      alt=""
      aria-hidden="true"
      className={`object-contain ${className}`}
    />
  );
}

interface MegaBadgeProps {
  compact?: boolean;
}

export function MegaBadge({ compact = false }: MegaBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-fuchsia-400/35 bg-gradient-to-r from-cyan-500/15 via-fuchsia-500/15 to-amber-400/15 font-semibold uppercase tracking-wide text-fuchsia-100 ${
        compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
      }`}
    >
      <MegaIcon className={compact ? 'h-3.5 w-3' : 'h-4 w-3.5'} />
      <span>Mega</span>
    </span>
  );
}
