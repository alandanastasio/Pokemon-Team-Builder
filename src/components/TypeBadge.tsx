import { getTypeHex, getTypeIconUrl, TYPE_COLORS } from '../utils/pokemon';

interface TypeIconProps {
  type: string;
  className?: string;
}

export function TypeIcon({ type, className = 'h-4 w-4' }: TypeIconProps) {
  const label = TYPE_COLORS[type]?.label ?? type;
  return (
    <img
      src={getTypeIconUrl(type)}
      alt={label}
      title={label}
      className={`shrink-0 object-contain ${className}`}
    />
  );
}

interface TypeBadgeProps {
  type: string;
  compact?: boolean;
}

export function TypeBadge({ type, compact = false }: TypeBadgeProps) {
  const label = TYPE_COLORS[type]?.label ?? type;
  const hex = getTypeHex(type);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium text-slate-100 ${
        compact ? 'py-0.5 pl-0.5 pr-2 text-[10px]' : 'py-0.5 pl-1 pr-2.5 text-[11px]'
      }`}
      style={{
        borderColor: `${hex}B8`,
        backgroundColor: `${hex}28`,
      }}
    >
      <TypeIcon type={type} className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
      <span>{label}</span>
    </span>
  );
}
