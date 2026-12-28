export type BattleFormat = 'doubles' | 'singles';

export type StatKey = 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe';

export interface StatBlock {
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
}

export interface SpriteIconCoords {
  row: number;
  col: number;
}

export interface MegaFormRef {
  itemId: string;
  itemName: string;
  formId: string;
  formName: string;
}

export interface PokedexEntry {
  id: string;
  name: string;
  dexNum: number;
  pokeapiId: number;
  icon: SpriteIconCoords;
  sprite: string | null;
  types: string[];
  baseStats: StatBlock;
  bst: number;
  abilities: Record<string, string>;
  isMega: boolean;
  baseSpecies: string;
  requiredItem: string | null;
  megaForms: MegaFormRef[];
  legalInDoubles?: boolean;
  legalInSingles?: boolean;
}

export interface MoveEntry {
  id: string;
  name: string;
  type: string;
  category: 'Physical' | 'Special' | 'Status' | string;
  basePower: number;
  accuracy: number | boolean;
  pp: number;
  priority: number;
  target: string;
  shortDesc: string;
  desc: string;
}

export interface AbilityEntry {
  id: string;
  name: string;
  shortDesc: string;
  desc: string;
}

export interface ItemEntry {
  id: string;
  name: string;
  shortDesc: string;
  desc: string;
  isMegaStone: boolean;
  icon: SpriteIconCoords;
  megaEvolutions?: Record<string, string>;
}

export interface NatureEntry {
  id: string;
  name: string;
  plus: StatKey | null;
  minus: StatKey | null;
}

export interface LearnsetEntry {
  source: string;
  moves: string[];
}

export interface TypeChartData {
  types: string[];
  chart: Record<string, Record<string, number>>;
}

export interface UsageEntry {
  id: string;
  name: string;
  usage: number;
}

export interface SpreadUsage {
  raw: string;
  sp: StatBlock;
  totalSp: number;
  usage: number;
}

export interface TeammateEntry {
  id: string;
  name: string;
  rank: number | null;
}

export interface PokemonUsageData {
  id: string;
  name: string;
  slug: string;
  rank: number | null;
  types: string[];
  baseStats: StatBlock;
  moves: UsageEntry[];
  abilities: UsageEntry[];
  items: UsageEntry[];
  natures: UsageEntry[];
  spreads: SpreadUsage[];
  teammates: TeammateEntry[];
  trend: {
    dates: string[];
    ranks: number[];
  };
}

export interface RankingEntry {
  rank: number | null;
  id: string;
  name: string;
  types: string[];
}

export interface FormatData {
  format: BattleFormat;
  formatName: string;
  updated: string;
  speciesCount: number;
  rankings: RankingEntry[];
  pokemon: Record<string, PokemonUsageData>;
}

export interface ChampionsReferenceData {
  pokedex: Record<string, PokedexEntry>;
  moves: Record<string, MoveEntry>;
  abilities: Record<string, AbilityEntry>;
  items: Record<string, ItemEntry>;
  natures: Record<string, NatureEntry>;
  learnsets: Record<string, LearnsetEntry>;
  typeChart: TypeChartData;
}

export interface ChampionsMetadata {
  schemaVersion: number;
  downloadedAt: string;
  source: {
    mode: string;
    capturedOn: string;
    manifestGeneratedAt?: number;
    formatsUpdated: Record<string, string>;
    attribution: string;
  };
  mechanics: {
    level: number;
    spTotalMax: number;
    spStatMax: number;
    ivsFixed: number;
    megaEnabled?: boolean;
    teraEnabled?: boolean;
  };
  lastRefreshDiff?: {
    added: string[];
    removed: string[];
  };
  formats: BattleFormat[];
  counts: {
    doublesSpecies?: number;
    singlesSpecies?: number;
    pokedexEntries: number;
    megaForms: number;
    moves: number;
    abilities: number;
    items: number;
    natures: number;
    learnsets: number;
  };
  assets?: {
    pokemonSheet: {
      path: string;
      tileWidth: number;
      tileHeight: number;
      columns: number;
    };
    itemSheet: {
      path: string;
      tileWidth: number;
      tileHeight: number;
      columns: number;
    };
    pokemonSpriteFormat: string;
    pokemonSpriteSize: number;
    pokemonSpritesCount: number;
    totalBytes: number;
    missingSprites: string[];
  };
}
