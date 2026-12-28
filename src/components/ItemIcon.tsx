import type { ItemEntry } from '../types/champions';

interface ItemIconProps {
  item: ItemEntry | undefined;
  className?: string;
}

export function ItemIcon({ item, className = '' }: ItemIconProps) {
  if (!item) {
    return (
      <span
        className={`inline-block h-6 w-6 shrink-0 rounded-md border border-dashed border-white/15 bg-white/[0.02] ${className}`}
        aria-hidden="true"
      />
    );
  }

  return (
    <span
      className={`inline-block h-6 w-6 shrink-0 bg-no-repeat ${className}`}
      style={{
        backgroundImage: "url('/data/assets/sheets/itemicons-sheet.png')",
        backgroundPosition: `-${item.icon.col * 24}px -${item.icon.row * 24}px`,
        imageRendering: 'pixelated',
      }}
      role="img"
      aria-label={item.name}
    />
  );
}
