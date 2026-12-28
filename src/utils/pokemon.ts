import type {
  BattleFormat,
  ChampionsReferenceData,
  FormatData,
  NatureEntry,
  PokedexEntry,
  StatBlock,
  StatKey,
} from '../types/champions';
import type { TeamMember } from '../types/team';

export const SP_TOTAL_MAX = 66;
export const SP_STAT_MAX = 32;

export const EMPTY_SP: StatBlock = {
  hp: 0,
  atk: 0,
  def: 0,
  spa: 0,
  spd: 0,
  spe: 0,
};

export interface StatMetaItem {
  key: StatKey;
  label: string;
  shortLabel: string;
  barColor: string;
}

export const STAT_META: StatMetaItem[] = [
  { key: 'hp', label: 'PS', shortLabel: 'HP', barColor: 'bg-emerald-400' },
  { key: 'atk', label: 'Ataque', shortLabel: 'Atk', barColor: 'bg-orange-400' },
  { key: 'def', label: 'Defensa', shortLabel: 'Def', barColor: 'bg-amber-400' },
  { key: 'spa', label: 'At. Esp.', shortLabel: 'SpA', barColor: 'bg-sky-400' },
  { key: 'spd', label: 'Def. Esp.', shortLabel: 'SpD', barColor: 'bg-indigo-400' },
  { key: 'spe', label: 'Velocidad', shortLabel: 'Spe', barColor: 'bg-pink-400' },
];

export const STAT_LABEL_MAP: Record<StatKey, string> = {
  hp: 'HP',
  atk: 'Atk',
  def: 'Def',
  spa: 'SpA',
  spd: 'SpD',
  spe: 'Spe',
};

export interface TypeStyle {
  badge: string;
  border: string;
  dot: string;
  hex: string;
  icon: string;
  label: string;
}

export const TYPE_COLORS: Record<string, TypeStyle> = {
  Bug: {
    badge: 'border-lime-400/30 bg-lime-400/10 text-lime-300',
    border: 'border-lime-400',
    dot: 'bg-lime-400',
    hex: '#91A119',
    icon: '/data/assets/types/bug.png',
    label: 'Bicho',
  },
  Dark: {
    badge: 'border-slate-500/40 bg-slate-600/20 text-slate-300',
    border: 'border-slate-400',
    dot: 'bg-slate-400',
    hex: '#50413F',
    icon: '/data/assets/types/dark.png',
    label: 'Siniestro',
  },
  Dragon: {
    badge: 'border-indigo-400/35 bg-indigo-500/15 text-indigo-300',
    border: 'border-indigo-400',
    dot: 'bg-indigo-400',
    hex: '#5060E1',
    icon: '/data/assets/types/dragon.png',
    label: 'Dragón',
  },
  Electric: {
    badge: 'border-yellow-400/35 bg-yellow-400/10 text-yellow-300',
    border: 'border-yellow-400',
    dot: 'bg-yellow-400',
    hex: '#FAC000',
    icon: '/data/assets/types/electric.png',
    label: 'Eléctrico',
  },
  Fairy: {
    badge: 'border-pink-400/35 bg-pink-400/10 text-pink-300',
    border: 'border-pink-400',
    dot: 'bg-pink-400',
    hex: '#EF70EF',
    icon: '/data/assets/types/fairy.png',
    label: 'Hada',
  },
  Fighting: {
    badge: 'border-orange-500/35 bg-orange-500/15 text-orange-300',
    border: 'border-orange-500',
    dot: 'bg-orange-500',
    hex: '#FF8000',
    icon: '/data/assets/types/fighting.png',
    label: 'Lucha',
  },
  Fire: {
    badge: 'border-red-400/35 bg-red-500/15 text-red-300',
    border: 'border-red-500',
    dot: 'bg-red-400',
    hex: '#E62829',
    icon: '/data/assets/types/fire.png',
    label: 'Fuego',
  },
  Flying: {
    badge: 'border-sky-300/35 bg-sky-400/10 text-sky-200',
    border: 'border-sky-300',
    dot: 'bg-sky-300',
    hex: '#81B9EF',
    icon: '/data/assets/types/flying.png',
    label: 'Volador',
  },
  Ghost: {
    badge: 'border-purple-400/35 bg-purple-500/15 text-purple-300',
    border: 'border-purple-400',
    dot: 'bg-purple-400',
    hex: '#704170',
    icon: '/data/assets/types/ghost.png',
    label: 'Fantasma',
  },
  Grass: {
    badge: 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300',
    border: 'border-emerald-400',
    dot: 'bg-emerald-400',
    hex: '#3FA129',
    icon: '/data/assets/types/grass.png',
    label: 'Planta',
  },
  Ground: {
    badge: 'border-amber-500/35 bg-amber-500/15 text-amber-300',
    border: 'border-amber-500',
    dot: 'bg-amber-500',
    hex: '#915121',
    icon: '/data/assets/types/ground.png',
    label: 'Tierra',
  },
  Ice: {
    badge: 'border-cyan-300/35 bg-cyan-300/10 text-cyan-200',
    border: 'border-cyan-300',
    dot: 'bg-cyan-300',
    hex: '#3FD8FF',
    icon: '/data/assets/types/ice.png',
    label: 'Hielo',
  },
  Normal: {
    badge: 'border-stone-400/30 bg-stone-400/10 text-stone-300',
    border: 'border-stone-300/80',
    dot: 'bg-stone-300',
    hex: '#9FA19F',
    icon: '/data/assets/types/normal.png',
    label: 'Normal',
  },
  Poison: {
    badge: 'border-fuchsia-400/35 bg-fuchsia-500/15 text-fuchsia-300',
    border: 'border-fuchsia-400',
    dot: 'bg-fuchsia-400',
    hex: '#9141CB',
    icon: '/data/assets/types/poison.png',
    label: 'Veneno',
  },
  Psychic: {
    badge: 'border-rose-400/35 bg-rose-500/15 text-rose-300',
    border: 'border-rose-400',
    dot: 'bg-rose-400',
    hex: '#EF4179',
    icon: '/data/assets/types/psychic.png',
    label: 'Psíquico',
  },
  Rock: {
    badge: 'border-yellow-600/40 bg-yellow-700/20 text-yellow-200',
    border: 'border-yellow-600',
    dot: 'bg-yellow-500',
    hex: '#AFA981',
    icon: '/data/assets/types/rock.png',
    label: 'Roca',
  },
  Steel: {
    badge: 'border-slate-300/30 bg-slate-300/10 text-slate-200',
    border: 'border-slate-300',
    dot: 'bg-slate-300',
    hex: '#60A1B8',
    icon: '/data/assets/types/steel.png',
    label: 'Acero',
  },
  Water: {
    badge: 'border-blue-400/35 bg-blue-500/15 text-blue-300',
    border: 'border-blue-400',
    dot: 'bg-blue-400',
    hex: '#2980EF',
    icon: '/data/assets/types/water.png',
    label: 'Agua',
  },
};

export function getTypeHex(type: string): string {
  return TYPE_COLORS[type]?.hex ?? '#94A3B8';
}

export function getTypeIconUrl(type: string): string {
  return TYPE_COLORS[type]?.icon ?? `/data/assets/types/${type.toLowerCase()}.png`;
}

export const ALL_TYPES = Object.keys(TYPE_COLORS);

export function toId(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Exact Pokémon Champions Level 50 stat formula (IVs fixed at 31, SP 0..32, total <= 66).
 */
export function calculateLevel50Stats(
  baseStats: StatBlock,
  sp: StatBlock,
  nature: NatureEntry | null
): StatBlock {
  const applyNature = (raw: number, key: StatKey): number => {
    if (nature?.plus === key && nature.minus !== key) {
      return Math.floor((raw * 11) / 10);
    }
    if (nature?.minus === key && nature.plus !== key) {
      return Math.floor((raw * 9) / 10);
    }
    return raw;
  };

  return {
    hp: baseStats.hp === 1 ? 1 : baseStats.hp + 75 + sp.hp,
    atk: applyNature(baseStats.atk + 20 + sp.atk, 'atk'),
    def: applyNature(baseStats.def + 20 + sp.def, 'def'),
    spa: applyNature(baseStats.spa + 20 + sp.spa, 'spa'),
    spd: applyNature(baseStats.spd + 20 + sp.spd, 'spd'),
    spe: applyNature(baseStats.spe + 20 + sp.spe, 'spe'),
  };
}

export function totalSp(sp: StatBlock): number {
  return sp.hp + sp.atk + sp.def + sp.spa + sp.spd + sp.spe;
}

export function clampSpUpdate(sp: StatBlock, key: StatKey, nextVal: number): StatBlock {
  const sanitized = Number.isFinite(nextVal) ? Math.round(nextVal) : 0;
  const usedByOthers = totalSp(sp) - sp[key];
  const maxAllowed = Math.max(0, Math.min(SP_STAT_MAX, SP_TOTAL_MAX - usedByOthers));
  const clamped = Math.max(0, Math.min(maxAllowed, sanitized));
  return { ...sp, [key]: clamped };
}

export function getEffectiveForm(
  pokedex: Record<string, PokedexEntry>,
  pokemonId: string,
  itemId?: string | null
): {
  base: PokedexEntry | undefined;
  effective: PokedexEntry | undefined;
  isMegaActive: boolean;
} {
  const base = pokedex[pokemonId];
  if (!base) {
    return { base: undefined, effective: undefined, isMegaActive: false };
  }
  if (itemId && base.megaForms.length > 0) {
    const match = base.megaForms.find((m) => m.itemId === itemId);
    if (match && pokedex[match.formId]) {
      return { base, effective: pokedex[match.formId], isMegaActive: true };
    }
  }
  return { base, effective: base, isMegaActive: false };
}

export function getSpriteUrl(entry: PokedexEntry | undefined, fallbackId: string): string {
  if (entry?.sprite) {
    return `/data/${entry.sprite}`;
  }
  return `/data/assets/pokemon/${fallbackId}.webp`;
}

export function isLegalInFormat(
  entry: PokedexEntry | undefined,
  format: BattleFormat
): boolean {
  if (!entry) return true;
  if (format === 'doubles') {
    return entry.legalInDoubles ?? true;
  }
  return entry.legalInSingles ?? true;
}

export function formatNatureEffect(nature: NatureEntry | null | undefined): string {
  if (!nature || !nature.plus || !nature.minus) {
    return 'Neutra';
  }
  return `+${STAT_LABEL_MAP[nature.plus]} / -${STAT_LABEL_MAP[nature.minus]}`;
}

export function formatCategoryShort(category: string): string {
  if (category === 'Physical') return 'Fís';
  if (category === 'Special') return 'Esp';
  return 'Est';
}

export function buildDefaultMember(
  pokemonId: string,
  ref: ChampionsReferenceData,
  formatData: FormatData | null
): TeamMember {
  const dex = ref.pokedex[pokemonId];
  const usage = formatData?.pokemon[pokemonId];

  const abilityId =
    usage?.abilities[0]?.id ??
    (dex
      ? toId(dex.abilities['0'] ?? dex.abilities['H'] ?? Object.values(dex.abilities)[0] ?? '')
      : null);

  const itemId = usage?.items[0]?.id ?? null;

  const natureId =
    usage?.natures.find((n) => n.id in ref.natures)?.id ?? 'hardy';

  const moves: string[] = [];
  if (usage?.moves) {
    for (const mv of usage.moves) {
      if (moves.length >= 4) break;
      if (!moves.includes(mv.id)) moves.push(mv.id);
    }
  }
  if (moves.length < 4) {
    const learnset = ref.learnsets[pokemonId]?.moves ?? [];
    for (const mvId of learnset) {
      if (moves.length >= 4) break;
      if (!moves.includes(mvId)) moves.push(mvId);
    }
  }
  while (moves.length < 4) {
    moves.push('');
  }

  const sp: StatBlock = usage?.spreads[0]
    ? { ...usage.spreads[0].sp }
    : { ...EMPTY_SP };

  return {
    pokemonId,
    itemId,
    abilityId: abilityId || null,
    natureId,
    moves,
    sp,
  };
}
