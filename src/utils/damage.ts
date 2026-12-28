import type {
  BattleFormat,
  ChampionsReferenceData,
  FormatData,
  MoveEntry,
  NatureEntry,
  PokedexEntry,
  StatBlock,
  TypeChartData,
} from '../types/champions';
import { calculateLevel50Stats, EMPTY_SP, SP_STAT_MAX, toId } from './pokemon';
import {
  getNatureStatModifier,
  getOpponentPopularNatureVariants,
  type MyPopularNatureCandidate,
} from './natures';

export type WeatherType = 'none' | 'sun' | 'rain' | 'snow' | 'sand';
export type TerrainType = 'none' | 'grassy' | 'electric' | 'psychic';
export type StatStage = -6 | -5 | -4 | -3 | -2 | -1 | 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type DefenderBulkMode = 'meta' | 'uninvested' | 'maxBulk';

export interface DamageConditions {
  format: BattleFormat;
  weather: WeatherType;
  terrain: TerrainType;
  attackerStage: StatStage;
  defenderStage?: StatStage;
  defenderAtkStage?: StatStage;
  attackerPositiveStageSum?: number;
  isSpread: boolean;
  helpingHand: boolean;
  attackerBurned: boolean;
  defenderBurned?: boolean;
  defenderScreen: boolean;
  isCrit?: boolean;
}

export interface DamageResult {
  rolls: number[];
  minDmg: number;
  maxDmg: number;
  minPct: number;
  maxPct: number;
  effectiveness: number;
  ohkoChance: number;
  twoHkoChance: number;
  tier: 'immune' | 'ohko' | 'ohko-roll' | '2hko' | '2hko-roll' | '3hko+';
  sashTriggered?: boolean;
}

export interface OffenseBenchmark {
  key: string;
  pokemonId: string;
  formId: string;
  name: string;
  rank: number | null;
  isMega: boolean;
  isMirror: boolean;
  defenderHp: number;
  defenderDefLabel: string;
  defenderItemId: string | null;
  defenderItemName: string | null;
  damage: DamageResult;
  minSpForOhko: number | null;
  minSpFor2hko: number | null;
}

export interface OffenseNatureComparison {
  candidate: MyPopularNatureCandidate;
  statValue: number;
  ohkoCount: number;
  twoHkoOrBetterCount: number;
  deltaOhko: number;
  delta2hko: number;
}

export interface OffenseAnalysis {
  statValue: number;
  ohko: OffenseBenchmark[];
  ohkoRoll: OffenseBenchmark[];
  twoHko: OffenseBenchmark[];
  other: OffenseBenchmark[];
  guaranteedOhkoCount: number;
  guaranteed2hkoOrBetterCount: number;
  minSpForCurrentTier: number;
  maxReachableOhkoCount: number;
  maxReachable2hkoOrBetterCount: number;
  minSpForMaxReachable: number;
  nextBreakpoint: {
    sp: number;
    statValue: number;
    kind: 'ohko' | '2hko';
    newlyReached: OffenseBenchmark[];
  } | null;
  natureComparisons: OffenseNatureComparison[];
}

export const TYPE_BOOST_ITEMS: Record<string, string> = {
  blackbelt: 'Fighting',
  blackglasses: 'Dark',
  charcoal: 'Fire',
  dragonfang: 'Dragon',
  fairyfeather: 'Fairy',
  hardstone: 'Rock',
  magnet: 'Electric',
  metalcoat: 'Steel',
  miracleseed: 'Grass',
  mysticwater: 'Water',
  nevermeltice: 'Ice',
  poisonbarb: 'Poison',
  sharpbeak: 'Flying',
  silkscarf: 'Normal',
  silverpowder: 'Bug',
  softsand: 'Ground',
  spelltag: 'Ghost',
  twistedspoon: 'Psychic',
  dracoplate: 'Dragon',
  dreadplate: 'Dark',
  earthplate: 'Ground',
  fistplate: 'Fighting',
  flameplate: 'Fire',
  icicleplate: 'Ice',
  insectplate: 'Bug',
  ironplate: 'Steel',
  meadowplate: 'Grass',
  mindplate: 'Psychic',
  pixieplate: 'Fairy',
  skyplate: 'Flying',
  splashplate: 'Water',
  spookyplate: 'Ghost',
  stoneplate: 'Rock',
  toxicplate: 'Poison',
  zapplate: 'Electric',
};

export const RESIST_BERRIES: Record<string, string> = {
  babiriberry: 'Steel',
  chartiberry: 'Rock',
  chilanberry: 'Normal',
  chopleberry: 'Fighting',
  cobaberry: 'Flying',
  colburberry: 'Dark',
  habanberry: 'Dragon',
  kasibberry: 'Ghost',
  kebiaberry: 'Poison',
  occaberry: 'Fire',
  passhoberry: 'Water',
  payapaberry: 'Psychic',
  rindoberry: 'Grass',
  roseliberry: 'Fairy',
  shucaberry: 'Ground',
  tangaberry: 'Bug',
  wacanberry: 'Electric',
  yacheberry: 'Ice',
};

const ATE_ABILITIES: Record<string, string> = {
  pixilate: 'Fairy',
  aerilate: 'Flying',
  refrigerate: 'Ice',
  galvanize: 'Electric',
  dragonize: 'Dragon',
};

const SOUND_MOVES = new Set([
  'alluringvoice',
  'boomburst',
  'bugbuzz',
  'chatter',
  'clangingscales',
  'disarmingvoice',
  'echoedvoice',
  'eeriespell',
  'hypervoice',
  'overdrive',
  'psychicnoise',
  'relicsong',
  'round',
  'snarl',
  'snore',
  'sparklingaria',
  'torchsong',
  'uproar',
]);

const PUNCH_MOVES = new Set([
  'bulletpunch',
  'cometpunch',
  'dizzypunch',
  'doubleironbash',
  'drainpunch',
  'dynamicpunch',
  'firepunch',
  'focuspunch',
  'hammerarm',
  'headlongrush',
  'icehammer',
  'icepunch',
  'jetpunch',
  'machpunch',
  'megapunch',
  'meteormash',
  'plasmafists',
  'poweruppunch',
  'ragefist',
  'shadowpunch',
  'skyuppercut',
  'surgingstrikes',
  'thunderpunch',
  'wickedblow',
]);

const BITE_MOVES = new Set([
  'bite',
  'crunch',
  'firefang',
  'fishiousrend',
  'hyperfang',
  'icefang',
  'jawlock',
  'poisonfang',
  'psychicfangs',
  'thunderfang',
]);

const SLICING_MOVES = new Set([
  'aerialace',
  'aircutter',
  'airslash',
  'aquacutter',
  'behemothblade',
  'bitterblade',
  'ceaselessedge',
  'crosspoison',
  'cut',
  'furycutter',
  'kowtowcleave',
  'leafblade',
  'mightycleave',
  'nightslash',
  'populationbomb',
  'psyblade',
  'psychocut',
  'razorleaf',
  'razorshell',
  'sacredsword',
  'secretsword',
  'slash',
  'solarblade',
  'stoneaxe',
  'tachyoncutter',
  'xscissor',
]);

const PULSE_MOVES = new Set([
  'aurasphere',
  'darkpulse',
  'dragonpulse',
  'originpulse',
  'terrainpulse',
  'waterpulse',
]);

const RECOIL_MOVES = new Set([
  'axekick',
  'bravebird',
  'doubleedge',
  'flareblitz',
  'headcharge',
  'headsmash',
  'highjumpkick',
  'jumpkick',
  'lightofruin',
  'submission',
  'supercellslam',
  'takedown',
  'volttackle',
  'wavecrash',
  'wildcharge',
  'woodhammer',
]);

const BULLET_MOVES = new Set([
  'acidspray',
  'aurasphere',
  'barrage',
  'beakblast',
  'bulletseed',
  'eggbomb',
  'electroball',
  'energyball',
  'focusblast',
  'gyroball',
  'iceball',
  'magnetbomb',
  'mistball',
  'mudbomb',
  'octazooka',
  'pollenpuff',
  'pyroball',
  'rockblast',
  'rockwrecker',
  'searingshot',
  'seedbomb',
  'shadowball',
  'sludgebomb',
  'syrupbomb',
  'weatherball',
  'zapcannon',
]);

const SHEER_FORCE_SECONDARY_RE =
  /(\d+%\s+chance\s+to\b|lowers the target's|raises the user's)/i;

const ALWAYS_CRIT_MOVES = new Set([
  'flowertrick',
  'wickedblow',
  'surgingstrikes',
  'stormthrow',
  'frostbreath',
]);

const IGNORE_DEF_STAGE_MOVES = new Set([
  'sacredsword',
  'darkestlariat',
  'chipaway',
]);

const NON_CONTACT_PHYSICAL_MOVES = new Set([
  'stoneedge',
  'rockslide',
  'rocktomb',
  'rockblast',
  'rockwrecker',
  'smackdown',
  'earthquake',
  'bulldoze',
  'magnitude',
  'bonemerang',
  'boneclub',
  'bonerush',
  'poltergeist',
  'gunkshot',
  'precipiceblades',
  'iciclespear',
  'scaleshot',
  'pinmissile',
  'bulletseed',
  'sacredfire',
  'pyroball',
  'sandtomb',
  'fissure',
  'selfdestruct',
  'explosion',
  'dragondarts',
  'spiritshackle',
  'thousandarrows',
  'thousandwaves',
  'diamondstorm',
  'seedbomb',
  'iciclecrash',
  'poisonsting',
  'twineedle',
  'razorleaf',
  'petalblizzard',
  'leafage',
  'psychocut',
  'barrage',
  'eggbomb',
  'payday',
  'feint',
  'fling',
  'naturalgift',
  'present',
  'spikecannon',
  'magnetbomb',
]);

const FIXED_MULTI_HIT: Record<string, number> = {
  dualwingbeat: 2,
  twinbeam: 2,
  doublehit: 2,
  doublekick: 2,
  bonemerang: 2,
  geargrind: 2,
  doubleironbash: 2,
  surgingstrikes: 3,
  populationbomb: 10,
};

const VARIABLE_MULTI_HIT = new Set([
  'iciclespear',
  'rockblast',
  'bulletseed',
  'scaleshot',
  'watershuriken',
  'pinmissile',
  'armthrust',
  'tailslap',
  'bonerush',
  'furyattack',
  'furyswipes',
  'cometpunch',
  'barrage',
]);

export function isGrounded(
  types: string[],
  abilityId: string | null,
  itemId?: string | null
): boolean {
  if (itemId === 'ironball') return true;
  if (itemId === 'airballoon') return false;
  return (
    !types.includes('Flying') &&
    abilityId !== 'levitate' &&
    abilityId !== 'eelevate'
  );
}

export function resolveEffectiveMoveType(
  move: MoveEntry,
  attackerAbilityId: string | null,
  weather: WeatherType = 'none',
  terrain: TerrainType = 'none',
  attackerGrounded = true
): { type: string; ateBoost: boolean } {
  if (move.id === 'weatherball' && weather !== 'none') {
    const type =
      weather === 'sun'
        ? 'Fire'
        : weather === 'rain'
        ? 'Water'
        : weather === 'snow'
        ? 'Ice'
        : 'Rock';
    return { type, ateBoost: false };
  }
  if (move.id === 'terrainpulse' && attackerGrounded && terrain !== 'none') {
    const type =
      terrain === 'grassy'
        ? 'Grass'
        : terrain === 'electric'
        ? 'Electric'
        : 'Psychic';
    return { type, ateBoost: false };
  }
  if (
    move.type === 'Normal' &&
    attackerAbilityId &&
    attackerAbilityId in ATE_ABILITIES
  ) {
    return { type: ATE_ABILITIES[attackerAbilityId], ateBoost: true };
  }
  if (attackerAbilityId === 'liquidvoice' && SOUND_MOVES.has(move.id)) {
    return { type: 'Water', ateBoost: false };
  }
  return { type: move.type, ateBoost: false };
}

function hasSheerForceSecondary(move: MoveEntry): boolean {
  return SHEER_FORCE_SECONDARY_RE.test(move.shortDesc || '');
}

const PSYSHOCK_MOVES = new Set(['psyshock', 'psystrike', 'secretsword']);

export function isSpreadMove(move: MoveEntry): boolean {
  return move.target === 'allAdjacentFoes' || move.target === 'allAdjacent';
}

export function inferDefaultField(abilityId: string | null | undefined): {
  weather: WeatherType;
  terrain: TerrainType;
} {
  let weather: WeatherType = 'none';
  let terrain: TerrainType = 'none';
  if (abilityId === 'drought' || abilityId === 'orichalcumpulse') weather = 'sun';
  else if (abilityId === 'drizzle') weather = 'rain';
  else if (abilityId === 'snowwarning') weather = 'snow';
  else if (abilityId === 'sandstream') weather = 'sand';

  if (abilityId === 'grassysurge') terrain = 'grassy';
  else if (abilityId === 'electricsurge' || abilityId === 'hadronengine') terrain = 'electric';
  else if (abilityId === 'psychicsurge') terrain = 'psychic';

  return { weather, terrain };
}

export function getTypeEffectiveness(
  moveType: string,
  defenderTypes: string[],
  defenderAbilityId: string | null,
  typeChart: TypeChartData,
  attackerAbilityId?: string | null,
  moveId?: string,
  defenderItemId?: string | null
): number {
  if (moveType === 'Ground' && defenderItemId === 'airballoon') {
    return 0;
  }
  if (defenderAbilityId) {
    if (
      moveType === 'Ground' &&
      (defenderAbilityId === 'eartheater' ||
        ((defenderAbilityId === 'levitate' || defenderAbilityId === 'eelevate') &&
          defenderItemId !== 'ironball'))
    ) {
      return 0;
    }
    if (moveType === 'Fire' && defenderAbilityId === 'flashfire') {
      return 0;
    }
    if (
      moveType === 'Water' &&
      (defenderAbilityId === 'waterabsorb' ||
        defenderAbilityId === 'stormdrain' ||
        defenderAbilityId === 'dryskin')
    ) {
      return 0;
    }
    if (
      moveType === 'Electric' &&
      (defenderAbilityId === 'voltabsorb' ||
        defenderAbilityId === 'lightningrod' ||
        defenderAbilityId === 'motordrive')
    ) {
      return 0;
    }
    if (moveType === 'Grass' && defenderAbilityId === 'sapsipper') {
      return 0;
    }
  }

  const row = typeChart.chart[moveType];
  if (!row) return 1;
  let mult = 1;
  for (const defType of defenderTypes) {
    if (moveId === 'freezedry' && defType === 'Water') {
      mult *= 2;
      continue;
    }
    if (moveType === 'Ground' && defType === 'Flying' && defenderItemId === 'ironball') {
      continue;
    }
    if (
      defType === 'Ghost' &&
      attackerAbilityId === 'scrappy' &&
      (moveType === 'Normal' || moveType === 'Fighting')
    ) {
      continue;
    }
    mult *= row[defType] ?? 1;
  }
  return mult;
}

export function pokeRound(value: number): number {
  const frac = value % 1;
  return frac > 0.5 ? Math.ceil(value) : Math.floor(value);
}

function applyStage(stat: number, stage: StatStage): number {
  if (stage === 0) return stat;
  if (stage > 0) return Math.floor((stat * (2 + stage)) / 2);
  return Math.floor((stat * 2) / (2 - stage));
}

export interface CalculateDamageParams {
  move: MoveEntry;
  attackerPokemonId?: string;
  attackerTypes: string[];
  attackerStats: { atk: number; def: number; spa: number };
  attackerItemId: string | null;
  attackerAbilityId: string | null;
  defenderTypes: string[];
  defenderStats: { hp: number; def: number; spd: number };
  defenderAtkStat?: number;
  defenderItemId: string | null;
  defenderIsMegaStone?: boolean;
  defenderAbilityId: string | null;
  conditions: DamageConditions;
  typeChart: TypeChartData;
}

export function calculateDamage({
  move,
  attackerPokemonId,
  attackerTypes,
  attackerStats,
  attackerItemId,
  attackerAbilityId,
  defenderTypes,
  defenderStats,
  defenderAtkStat,
  defenderItemId,
  defenderIsMegaStone,
  defenderAbilityId,
  conditions,
  typeChart,
}: CalculateDamageParams): DamageResult {
  const zero: DamageResult = {
    rolls: Array(16).fill(0),
    minDmg: 0,
    maxDmg: 0,
    minPct: 0,
    maxPct: 0,
    effectiveness: 0,
    ohkoChance: 0,
    twoHkoChance: 0,
    tier: 'immune',
    sashTriggered: false,
  };

  if (move.category === 'Status' || (move.basePower <= 0 && move.id !== 'foulplay')) {
    return zero;
  }

  // Poltergeist fails if the target has no held item
  if (move.id === 'poltergeist' && !defenderItemId) {
    return zero;
  }

  const attackerGrounded = isGrounded(attackerTypes, attackerAbilityId, attackerItemId);
  const defenderGrounded = isGrounded(defenderTypes, defenderAbilityId, defenderItemId);

  const attackerIsBurned = conditions.attackerBurned || attackerItemId === 'flameorb';
  const attackerIsPoisoned = attackerItemId === 'toxicorb';
  const attackerIsStatused = attackerIsBurned || attackerIsPoisoned;
  const defenderIsStatused =
    Boolean(conditions.defenderBurned) ||
    defenderItemId === 'flameorb' ||
    defenderItemId === 'toxicorb';

  // Type-changing moves & abilities (Weather Ball, Terrain Pulse, -ate, Dragonize, Liquid Voice)
  const { type: moveType, ateBoost } = resolveEffectiveMoveType(
    move,
    attackerAbilityId,
    conditions.weather,
    conditions.terrain,
    attackerGrounded
  );

  // Move-flag immunities
  if (defenderAbilityId === 'soundproof' && SOUND_MOVES.has(move.id)) {
    return zero;
  }
  if (defenderAbilityId === 'bulletproof' && BULLET_MOVES.has(move.id)) {
    return zero;
  }

  const effectiveness = getTypeEffectiveness(
    moveType,
    defenderTypes,
    defenderAbilityId,
    typeChart,
    attackerAbilityId,
    move.id,
    defenderItemId
  );
  if (effectiveness === 0) {
    return zero;
  }

  const effectiveCrit =
    (Boolean(conditions.isCrit) || ALWAYS_CRIT_MOVES.has(move.id)) &&
    defenderAbilityId !== 'battlearmor' &&
    defenderAbilityId !== 'shellarmor';

  const isPhysical = move.category === 'Physical';
  const usesDefAsDefense = isPhysical || PSYSHOCK_MOVES.has(move.id);

  // Attack stat selection
  let atkStat: number;
  if (move.id === 'foulplay') {
    atkStat = defenderAtkStat ?? attackerStats.atk;
    const rawStage: StatStage = conditions.defenderAtkStage ?? 0;
    const effAtkStage: StatStage =
      defenderAbilityId === 'unaware'
        ? 0
        : effectiveCrit && rawStage < 0
        ? 0
        : rawStage;
    atkStat = applyStage(atkStat, effAtkStage);
  } else {
    atkStat =
      move.id === 'bodypress'
        ? attackerStats.def
        : isPhysical
        ? attackerStats.atk
        : attackerStats.spa;
    const effAtkStage: StatStage =
      defenderAbilityId === 'unaware'
        ? 0
        : effectiveCrit && conditions.attackerStage < 0
        ? 0
        : conditions.attackerStage;
    atkStat = applyStage(atkStat, effAtkStage);
  }

  if (attackerItemId === 'lightball' && attackerPokemonId?.startsWith('pikachu')) {
    atkStat *= 2;
  }

  if (isPhysical) {
    if (attackerAbilityId === 'slowstart') atkStat = Math.floor(atkStat / 2);
    if (attackerItemId === 'choiceband') atkStat = Math.floor((atkStat * 3) / 2);
    if (attackerAbilityId === 'hugepower' || attackerAbilityId === 'purepower') {
      atkStat *= 2;
    }
    if (attackerAbilityId === 'hustle') atkStat = Math.floor((atkStat * 3) / 2);
    if (attackerAbilityId === 'guts' && attackerIsStatused) {
      atkStat = Math.floor((atkStat * 3) / 2);
    }
  } else {
    if (attackerItemId === 'choicespecs') atkStat = Math.floor((atkStat * 3) / 2);
    if (attackerAbilityId === 'solarpower' && conditions.weather === 'sun') {
      atkStat = Math.floor((atkStat * 3) / 2);
    }
  }
  if (attackerAbilityId === 'firemane' && moveType === 'Fire') {
    atkStat = Math.floor((atkStat * 3) / 2);
  }
  if (attackerAbilityId === 'waterbubble' && moveType === 'Water') {
    atkStat *= 2;
  }
  if (defenderAbilityId === 'purifyingsalt' && moveType === 'Ghost') {
    atkStat = Math.floor(atkStat / 2);
  }

  // Defense stat selection (including Terrain Seeds +1 stage)
  let defStat = usesDefAsDefense ? defenderStats.def : defenderStats.spd;
  const seedBonus =
    (usesDefAsDefense &&
      ((defenderItemId === 'grassyseed' && conditions.terrain === 'grassy') ||
        (defenderItemId === 'electricseed' && conditions.terrain === 'electric'))) ||
    (!usesDefAsDefense &&
      defenderItemId === 'psychicseed' &&
      conditions.terrain === 'psychic')
      ? 1
      : 0;
  const rawDefStage = Math.min(6, (conditions.defenderStage ?? 0) + seedBonus) as StatStage;
  const effDefStage: StatStage =
    attackerAbilityId === 'unaware' || IGNORE_DEF_STAGE_MOVES.has(move.id)
      ? 0
      : effectiveCrit && rawDefStage > 0
      ? 0
      : rawDefStage;
  defStat = applyStage(defStat, effDefStage);
  if (usesDefAsDefense && defenderAbilityId === 'furcoat') {
    defStat *= 2;
  }
  if (
    usesDefAsDefense &&
    defenderAbilityId === 'marvelscale' &&
    defenderIsStatused
  ) {
    defStat = Math.floor((defStat * 3) / 2);
  }
  if (
    usesDefAsDefense &&
    defenderAbilityId === 'grasspelt' &&
    conditions.terrain === 'grassy'
  ) {
    defStat = Math.floor((defStat * 3) / 2);
  }
  if (!usesDefAsDefense && defenderItemId === 'assaultvest') {
    defStat = Math.floor((defStat * 3) / 2);
  }
  if (defenderItemId === 'eviolite') {
    defStat = Math.floor((defStat * 3) / 2);
  }
  if (usesDefAsDefense && conditions.weather === 'snow' && defenderTypes.includes('Ice')) {
    defStat = Math.floor((defStat * 3) / 2);
  }
  if (!usesDefAsDefense && conditions.weather === 'sand' && defenderTypes.includes('Rock')) {
    defStat = Math.floor((defStat * 3) / 2);
  }

  const applyBpModifiers = (rawBp: number): number => {
    let bp = rawBp;
    if (move.id === 'weatherball' && conditions.weather !== 'none') bp = 100;
    if (move.id === 'terrainpulse' && attackerGrounded && conditions.terrain !== 'none') bp = 100;
    if (move.id === 'storedpower' || move.id === 'powertrip') {
      bp = 20 + 20 * (conditions.attackerPositiveStageSum ?? Math.max(0, conditions.attackerStage));
    }
    if (move.id === 'knockoff' && defenderItemId && !defenderIsMegaStone) {
      bp = pokeRound(bp * 1.5);
    }
    if (move.id === 'acrobatics' && !attackerItemId) bp *= 2;
    if (move.id === 'expandingforce' && attackerGrounded && conditions.terrain === 'psychic') {
      bp = pokeRound(bp * 1.5);
    }
    if (move.id === 'risingvoltage' && defenderGrounded && conditions.terrain === 'electric') {
      bp *= 2;
    }
    if (move.id === 'psyblade' && conditions.terrain === 'electric') {
      bp = pokeRound(bp * 1.5);
    }
    if (
      (move.id === 'solarbeam' || move.id === 'solarblade') &&
      (conditions.weather === 'rain' ||
        conditions.weather === 'sand' ||
        conditions.weather === 'snow')
    ) {
      bp = pokeRound(bp * 0.5);
    }
    if (move.id === 'facade' && attackerIsStatused) bp *= 2;
    if (isPhysical && attackerAbilityId === 'toxicboost' && attackerIsPoisoned) {
      bp = pokeRound(bp * 1.5);
    }
    if (ateBoost) bp = pokeRound(bp * 1.2);
    if (attackerAbilityId === 'technician' && bp <= 60) bp = pokeRound(bp * 1.5);
    if (
      attackerAbilityId === 'toughclaws' &&
      isPhysical &&
      !isSpreadMove(move) &&
      !NON_CONTACT_PHYSICAL_MOVES.has(move.id)
    ) {
      bp = pokeRound(bp * 1.3);
    }
    if (attackerAbilityId === 'ironfist' && PUNCH_MOVES.has(move.id)) {
      bp = pokeRound(bp * 1.2);
    }
    if (attackerAbilityId === 'strongjaw' && BITE_MOVES.has(move.id)) {
      bp = pokeRound(bp * 1.5);
    }
    if (attackerAbilityId === 'megalauncher' && PULSE_MOVES.has(move.id)) {
      bp = pokeRound(bp * 1.5);
    }
    if (attackerAbilityId === 'sharpness' && SLICING_MOVES.has(move.id)) {
      bp = pokeRound(bp * 1.5);
    }
    if (attackerAbilityId === 'reckless' && RECOIL_MOVES.has(move.id)) {
      bp = pokeRound(bp * 1.2);
    }
    if (attackerAbilityId === 'punkrock' && SOUND_MOVES.has(move.id)) {
      bp = pokeRound(bp * 1.3);
    }
    if (attackerAbilityId === 'sheerforce' && hasSheerForceSecondary(move)) {
      bp = pokeRound(bp * 1.3);
    }
    if (attackerAbilityId === 'transistor' && moveType === 'Electric') {
      bp = pokeRound(bp * 1.3);
    }
    if (attackerAbilityId === 'dragonsmaw' && moveType === 'Dragon') {
      bp = pokeRound(bp * 1.5);
    }
    if (attackerAbilityId === 'steelyspirit' && moveType === 'Steel') {
      bp = pokeRound(bp * 1.5);
    }
    if (
      (attackerAbilityId === 'fairyaura' || defenderAbilityId === 'fairyaura') &&
      moveType === 'Fairy'
    ) {
      bp = pokeRound(bp * (5448 / 4096));
    }
    if (
      attackerAbilityId === 'sandforce' &&
      conditions.weather === 'sand' &&
      (moveType === 'Rock' || moveType === 'Ground' || moveType === 'Steel')
    ) {
      bp = pokeRound(bp * 1.3);
    }
    if (
      defenderAbilityId === 'thickfat' &&
      (moveType === 'Fire' || moveType === 'Ice')
    ) {
      bp = pokeRound(bp * 0.5);
    }
    if (defenderAbilityId === 'waterbubble' && moveType === 'Fire') {
      bp = pokeRound(bp * 0.5);
    }
    if (defenderAbilityId === 'dryskin' && moveType === 'Fire') {
      bp = pokeRound(bp * 1.25);
    }
    if (attackerItemId === 'muscleband' && isPhysical) bp = pokeRound(bp * 1.1);
    if (attackerItemId === 'wiseglasses' && !isPhysical) bp = pokeRound(bp * 1.1);
    if (attackerItemId && TYPE_BOOST_ITEMS[attackerItemId] === moveType) {
      bp = pokeRound(bp * 1.2);
    }
    if (attackerItemId === 'normalgem' && moveType === 'Normal') {
      bp = pokeRound(bp * 1.3);
    }
    if (conditions.helpingHand) bp = pokeRound(bp * 1.5);
    if (attackerGrounded && conditions.terrain === 'grassy' && moveType === 'Grass') {
      bp = pokeRound(bp * 1.3);
    } else if (
      defenderGrounded &&
      conditions.terrain === 'grassy' &&
      (move.id === 'earthquake' || move.id === 'bulldoze')
    ) {
      bp = pokeRound(bp * 0.5);
    } else if (attackerGrounded && conditions.terrain === 'electric' && moveType === 'Electric') {
      bp = pokeRound(bp * 1.3);
    } else if (attackerGrounded && conditions.terrain === 'psychic' && moveType === 'Psychic') {
      bp = pokeRound(bp * 1.3);
    }
    return bp;
  };

  const isStab = attackerTypes.includes(moveType);
  const stabMult = isStab ? (attackerAbilityId === 'adaptability' ? 2 : 1.5) : 1;

  const isBurnedHalved =
    isPhysical &&
    attackerIsBurned &&
    attackerAbilityId !== 'guts' &&
    move.id !== 'facade';

  const screenMult = conditions.defenderScreen
    ? conditions.format === 'doubles'
      ? 2732 / 4096
      : 0.5
    : 1;

  const resistBerryApplies = Boolean(
    defenderItemId &&
      ((RESIST_BERRIES[defenderItemId] === moveType && effectiveness > 1) ||
        (defenderItemId === 'chilanberry' && moveType === 'Normal'))
  );

  const computeSingleHitRolls = (rawBp: number): number[] => {
    const bp = applyBpModifiers(rawBp);
    // Level 50 base damage formula: floor(floor(floor(22 * bp * atk / def) / 50) + 2)
    let baseDmg = Math.floor(Math.floor((22 * bp * atkStat) / Math.max(1, defStat)) / 50) + 2;

    if (conditions.isSpread) {
      baseDmg = pokeRound(baseDmg * 0.75);
    }
    if (conditions.weather === 'sun') {
      if (moveType === 'Fire') baseDmg = pokeRound(baseDmg * 1.5);
      if (moveType === 'Water') baseDmg = pokeRound(baseDmg * 0.5);
    } else if (conditions.weather === 'rain') {
      if (moveType === 'Water') baseDmg = pokeRound(baseDmg * 1.5);
      if (moveType === 'Fire') baseDmg = pokeRound(baseDmg * 0.5);
    }

    const hitRolls: number[] = [];
    for (let r = 85; r <= 100; r++) {
      let dmg = Math.floor((baseDmg * r) / 100);
      if (effectiveCrit) dmg = pokeRound(dmg * 1.5);
      if (isStab) dmg = pokeRound(dmg * stabMult);
      dmg = Math.floor(dmg * effectiveness);
      if (isBurnedHalved) dmg = pokeRound(dmg * 0.5);
      if (conditions.defenderScreen && !effectiveCrit) dmg = pokeRound(dmg * screenMult);
      if (effectiveCrit && attackerAbilityId === 'sniper') {
        dmg = pokeRound(dmg * 1.5);
      }
      if (attackerAbilityId === 'tintedlens' && effectiveness < 1) {
        dmg *= 2;
      }
      if (defenderAbilityId === 'punkrock' && SOUND_MOVES.has(move.id)) {
        dmg = pokeRound(dmg * 0.5);
      }
      if (
        (defenderAbilityId === 'filter' ||
          defenderAbilityId === 'solidrock' ||
          defenderAbilityId === 'prismarmor') &&
        effectiveness > 1
      ) {
        dmg = pokeRound(dmg * 0.75);
      }
      if (defenderAbilityId === 'multiscale') {
        dmg = pokeRound(dmg * 0.5);
      }
      if (attackerItemId === 'lifeorb') dmg = pokeRound(dmg * 1.3);
      if (attackerItemId === 'expertbelt' && effectiveness > 1) {
        dmg = pokeRound(dmg * 1.2);
      }
      if (resistBerryApplies) dmg = pokeRound(dmg * 0.5);
      hitRolls.push(Math.max(1, dmg));
    }
    return hitRolls;
  };

  let rolls: number[];
  let totalHits = 1;
  if (move.id === 'tripleaxel') {
    totalHits = 3;
    const h1 = computeSingleHitRolls(20);
    const h2 = computeSingleHitRolls(40);
    const h3 = computeSingleHitRolls(60);
    rolls = h1.map((v, idx) => v + h2[idx] + h3[idx]);
  } else if (move.id === 'triplekick') {
    totalHits = 3;
    const h1 = computeSingleHitRolls(10);
    const h2 = computeSingleHitRolls(20);
    const h3 = computeSingleHitRolls(30);
    rolls = h1.map((v, idx) => v + h2[idx] + h3[idx]);
  } else {
    totalHits =
      move.id === 'dragondarts'
        ? conditions.format === 'singles'
          ? 2
          : 1
        : FIXED_MULTI_HIT[move.id] ??
          (VARIABLE_MULTI_HIT.has(move.id)
            ? attackerAbilityId === 'skilllink'
              ? 5
              : attackerItemId === 'loadeddice'
              ? 4
              : 3
            : 1);
    const singleRolls = computeSingleHitRolls(move.basePower);
    rolls = totalHits > 1 ? singleRolls.map((v) => v * totalHits) : singleRolls;
  }

  const minDmg = rolls[0];
  const maxDmg = rolls[15];
  const hp = Math.max(1, defenderStats.hp);
  const minPct = (minDmg / hp) * 100;
  const maxPct = (maxDmg / hp) * 100;

  const sashTriggered =
    defenderItemId === 'focussash' && totalHits === 1 && maxDmg >= hp;

  let ohkoRolls = 0;
  if (!sashTriggered) {
    for (const d of rolls) {
      if (d >= hp) ohkoRolls++;
    }
  }
  const ohkoChance = (ohkoRolls / 16) * 100;

  let twoHkoPairs = 0;
  const sitrusThreshold = Math.floor(hp / 2);
  const sitrusHeal = Math.floor(hp / 4);
  for (const d1 of rolls) {
    for (const d2 of rolls) {
      if (sashTriggered && d1 >= hp) {
        // Survives hit 1 at 1 HP; hit 2 finishes the KO
        twoHkoPairs++;
      } else if (d1 >= hp) {
        twoHkoPairs++;
      } else if (
        defenderItemId === 'sitrusberry' &&
        hp - d1 <= sitrusThreshold
      ) {
        if (d1 + d2 >= hp + sitrusHeal) twoHkoPairs++;
      } else if (d1 + d2 >= hp) {
        twoHkoPairs++;
      }
    }
  }
  const twoHkoChance = (twoHkoPairs / 256) * 100;

  let tier: DamageResult['tier'];
  if (ohkoRolls === 16) tier = 'ohko';
  else if (ohkoRolls > 0) tier = 'ohko-roll';
  else if (twoHkoPairs === 256) tier = '2hko';
  else if (twoHkoPairs > 0) tier = '2hko-roll';
  else tier = '3hko+';

  return {
    rolls,
    minDmg,
    maxDmg,
    minPct,
    maxPct,
    effectiveness,
    ohkoChance,
    twoHkoChance,
    tier,
    sashTriggered,
  };
}

function getDefenderAbilityId(
  dex: PokedexEntry,
  pokemonId: string,
  formatData: FormatData
): string | null {
  const usage = formatData.pokemon[pokemonId];
  if (usage?.abilities[0]?.id) {
    return usage.abilities[0].id;
  }
  const first = dex.abilities['0'] ?? Object.values(dex.abilities)[0];
  return first ? toId(first) : null;
}

interface ResolvedDefenderSpec {
  stats: { hp: number; atk: number; def: number; spd: number };
  label: string;
  itemId: string | null;
  itemName: string | null;
  keySuffix: string;
}

function resolveDefenderVariants(
  dex: PokedexEntry,
  pokemonId: string,
  formatData: FormatData,
  reference: ChampionsReferenceData,
  statKey: 'atk' | 'spa',
  relevantDefStat: 'def' | 'spd',
  mode: DefenderBulkMode,
  includeDefItems: boolean,
  isMega: boolean,
  megaItemId: string | null
): ResolvedDefenderSpec[] {
  if (mode === 'uninvested') {
    const st = calculateLevel50Stats(dex.baseStats, EMPTY_SP, null);
    return [
      {
        stats: { hp: st.hp, atk: st.atk, def: st.def, spd: st.spd },
        label: '0 SP · Neutro',
        itemId: isMega ? megaItemId : null,
        itemName: null,
        keySuffix: mode,
      },
    ];
  }

  if (mode === 'maxBulk') {
    const nat: NatureEntry =
      relevantDefStat === 'def'
        ? { id: 'bold', name: 'Bold', plus: 'def', minus: 'atk' }
        : { id: 'calm', name: 'Calm', plus: 'spd', minus: 'atk' };
    const st = calculateLevel50Stats(
      dex.baseStats,
      {
        hp: 32,
        atk: 0,
        def: relevantDefStat === 'def' ? 32 : 0,
        spa: 0,
        spd: relevantDefStat === 'spd' ? 32 : 0,
        spe: 0,
      },
      nat
    );
    return [
      {
        stats: { hp: st.hp, atk: st.atk, def: st.def, spd: st.spd },
        label: relevantDefStat === 'def' ? '+Def · 32/32' : '+SpD · 32/32',
        itemId: isMega ? megaItemId : null,
        itemName: null,
        keySuffix: mode,
      },
    ];
  }

  // 'meta': all popular nature modifiers for the relevant defense stat
  const usage = formatData.pokemon[pokemonId];
  let itemId: string | null = isMega ? megaItemId : null;
  let itemName: string | null = null;
  if (!isMega && includeDefItems && usage?.items) {
    const defItem = usage.items.find(
      (i) =>
        i.usage >= 15 &&
        (i.id === 'assaultvest' ||
          i.id === 'eviolite' ||
          i.id === 'airballoon' ||
          i.id === 'grassyseed' ||
          i.id === 'electricseed' ||
          i.id === 'psychicseed' ||
          i.id === 'sitrusberry' ||
          i.id in RESIST_BERRIES)
    );
    if (defItem) {
      itemId = defItem.id;
      itemName = reference.items[defItem.id]?.name ?? defItem.name;
    }
  }

  const variants = getOpponentPopularNatureVariants(
    usage,
    reference,
    relevantDefStat,
    EMPTY_SP
  );

  // Use statKey only for clarity? No, relevantDefStat already accounts for Psyshock
  void statKey;

  return variants.map((v) => {
    const st = calculateLevel50Stats(dex.baseStats, v.sp, v.nature);
    const modTag =
      v.mod === 1
        ? relevantDefStat === 'def'
          ? ' (+Def)'
          : ' (+SpD)'
        : v.mod === -1
        ? relevantDefStat === 'def'
          ? ' (−Def)'
          : ' (−SpD)'
        : '';
    const usageTag = v.isMultiVariant ? ` ${v.usage}%` : '';
    return {
      stats: { hp: st.hp, atk: st.atk, def: st.def, spd: st.spd },
      label: `${v.nature.name}${modTag}${usageTag} · ${v.sp.hp}/${v.sp.def}/${v.sp.spd} SP`,
      itemId,
      itemName,
      keySuffix: v.keySuffix,
    };
  });
}

export interface AnalyzeOffenseParams {
  statKey: 'atk' | 'spa';
  myPokemonId: string;
  myEffectiveDex: PokedexEntry;
  myNature: NatureEntry | null;
  myCurrentSp: number;
  myOtherDefSp: number; // used if move is bodypress
  myItemId: string | null;
  myAbilityId: string | null;
  move: MoveEntry;
  conditions: DamageConditions;
  defenderBulkMode: DefenderBulkMode;
  includeDefItems: boolean;
  topN: number | null;
  reference: ChampionsReferenceData;
  formatData: FormatData;
  myNatureCandidates?: MyPopularNatureCandidate[];
}

export function analyzeOffense({
  statKey,
  myPokemonId,
  myEffectiveDex,
  myNature,
  myCurrentSp,
  myOtherDefSp,
  myItemId,
  myAbilityId,
  move,
  conditions,
  defenderBulkMode,
  includeDefItems,
  topN,
  reference,
  formatData,
  myNatureCandidates = [],
}: AnalyzeOffenseParams): OffenseAnalysis {
  const safeSp = Math.max(0, Math.min(SP_STAT_MAX, myCurrentSp));
  const relevantDefStat: 'def' | 'spd' =
    statKey === 'atk' || PSYSHOCK_MOVES.has(move.id) ? 'def' : 'spd';

  // Precompute attacker stats for SP 0..32
  const attackerStatsBySp = Array.from({ length: SP_STAT_MAX + 1 }, (_, sp) =>
    calculateLevel50Stats(
      myEffectiveDex.baseStats,
      {
        hp: 0,
        atk: statKey === 'atk' ? sp : 0,
        def: myOtherDefSp,
        spa: statKey === 'spa' ? sp : 0,
        spd: 0,
        spe: 0,
      },
      myNature
    )
  );

  const rankings = topN !== null ? formatData.rankings.slice(0, topN) : formatData.rankings;
  const benchmarks: OffenseBenchmark[] = [];
  const resolvedTargets: Array<{
    dex: PokedexEntry;
    defAbilityId: string | null;
    defInfo: ResolvedDefenderSpec;
  }> = [];
  const ohkoCountBySp = new Array<number>(SP_STAT_MAX + 1).fill(0);
  const twoHkoOrBetterBySp = new Array<number>(SP_STAT_MAX + 1).fill(0);

  for (const r of rankings) {
    const usage = formatData.pokemon[r.id];
    const baseDex = reference.pokedex[r.id];
    if (!baseDex) continue;

    const isMirror = r.id === myPokemonId;

    const targets: Array<{
      dex: PokedexEntry;
      isMega: boolean;
      megaItemId: string | null;
      key: string;
    }> = [];

    let totalMegaUsage = 0;
    for (const mega of baseDex.megaForms) {
      const megaDex = reference.pokedex[mega.formId];
      if (!megaDex) continue;
      const megaUsage = usage?.items.find((i) => i.id === mega.itemId)?.usage ?? 0;
      totalMegaUsage += megaUsage;
      if (megaUsage >= 5) {
        targets.push({
          dex: megaDex,
          isMega: true,
          megaItemId: mega.itemId,
          key: `${mega.formId}:mega`,
        });
      }
    }
    if (totalMegaUsage < 90) {
      targets.push({
        dex: baseDex,
        isMega: false,
        megaItemId: null,
        key: `${r.id}:base`,
      });
    }

    for (const t of targets) {
      const defAbilityId = getDefenderAbilityId(t.dex, r.id, formatData);
      const defVariants = resolveDefenderVariants(
        t.dex,
        r.id,
        formatData,
        reference,
        statKey,
        relevantDefStat,
        defenderBulkMode,
        includeDefItems,
        t.isMega,
        t.megaItemId
      );

      for (const defInfo of defVariants) {
        resolvedTargets.push({ dex: t.dex, defAbilityId, defInfo });

        let minSpForOhko: number | null = null;
        let minSpFor2hko: number | null = null;
        let currentDmg: DamageResult | null = null;

        for (let sp = 0; sp <= SP_STAT_MAX; sp++) {
          const res = calculateDamage({
            move,
            attackerPokemonId: myPokemonId,
            attackerTypes: myEffectiveDex.types,
            attackerStats: attackerStatsBySp[sp],
            attackerItemId: myItemId,
            attackerAbilityId: myAbilityId,
            defenderTypes: t.dex.types,
            defenderStats: defInfo.stats,
            defenderAtkStat: defInfo.stats.atk,
            defenderItemId: defInfo.itemId,
            defenderIsMegaStone: Boolean(defInfo.itemId && reference.items[defInfo.itemId]?.isMegaStone),
            defenderAbilityId: defAbilityId,
            conditions,
            typeChart: reference.typeChart,
          });

          if (res.tier === 'ohko') {
            ohkoCountBySp[sp]++;
            if (minSpForOhko === null) minSpForOhko = sp;
          }
          if (res.twoHkoChance >= 100) {
            twoHkoOrBetterBySp[sp]++;
            if (minSpFor2hko === null) minSpFor2hko = sp;
          }
          if (sp === safeSp) {
            currentDmg = res;
          }
        }

        if (currentDmg) {
          benchmarks.push({
            key: `${t.key}:${defInfo.keySuffix}`,
            pokemonId: r.id,
            formId: t.dex.id,
            name: t.dex.name,
            rank: r.rank,
            isMega: t.isMega,
            isMirror,
            defenderHp: defInfo.stats.hp,
            defenderDefLabel: defInfo.label,
            defenderItemId: defInfo.itemId,
            defenderItemName: defInfo.itemName,
            damage: currentDmg,
            minSpForOhko,
            minSpFor2hko,
          });
        }
      }
    }
  }

  const ohko = benchmarks
    .filter((b) => b.damage.tier === 'ohko')
    .sort((a, b) => a.damage.minPct - b.damage.minPct);
  const ohkoRoll = benchmarks
    .filter((b) => b.damage.tier === 'ohko-roll')
    .sort((a, b) => b.damage.ohkoChance - a.damage.ohkoChance || b.damage.maxPct - a.damage.maxPct);
  const twoHko = benchmarks
    .filter((b) => b.damage.tier === '2hko')
    .sort((a, b) => b.damage.maxPct - a.damage.maxPct);
  const other = benchmarks
    .filter((b) => b.damage.tier === '2hko-roll' || b.damage.tier === '3hko+' || b.damage.tier === 'immune')
    .sort((a, b) => b.damage.maxPct - a.damage.maxPct);

  const curOhko = ohkoCountBySp[safeSp];
  const cur2hko = twoHkoOrBetterBySp[safeSp];
  let minSpForCurrentTier = safeSp;
  for (let sp = 0; sp <= safeSp; sp++) {
    if (ohkoCountBySp[sp] >= curOhko && twoHkoOrBetterBySp[sp] >= cur2hko) {
      minSpForCurrentTier = sp;
      break;
    }
  }

  const maxOhko = ohkoCountBySp[SP_STAT_MAX];
  const max2hko = twoHkoOrBetterBySp[SP_STAT_MAX];
  let minSpForMaxReachable = SP_STAT_MAX;
  for (let sp = 0; sp <= SP_STAT_MAX; sp++) {
    if (ohkoCountBySp[sp] >= maxOhko && twoHkoOrBetterBySp[sp] >= max2hko) {
      minSpForMaxReachable = sp;
      break;
    }
  }

  let nextBreakpoint: OffenseAnalysis['nextBreakpoint'] = null;
  for (let sp = safeSp + 1; sp <= SP_STAT_MAX; sp++) {
    const newOhko = benchmarks.filter((b) => b.minSpForOhko === sp);
    if (newOhko.length > 0) {
      nextBreakpoint = {
        sp,
        statValue: attackerStatsBySp[sp][statKey],
        kind: 'ohko',
        newlyReached: newOhko,
      };
      break;
    }
    const new2hko = benchmarks.filter((b) => b.minSpFor2hko === sp && b.minSpForOhko !== sp);
    if (new2hko.length > 0) {
      nextBreakpoint = {
        sp,
        statValue: attackerStatsBySp[sp][statKey],
        kind: '2hko',
        newlyReached: new2hko,
      };
      break;
    }
  }

  // Cache nature comparisons by relevant stat modifier (at most 3 passes)
  const effectiveOffKey = move.id === 'bodypress' ? 'def' : statKey;
  const evalCache = new Map<string, { statValue: number; ohkoCount: number; twoHkoOrBetterCount: number }>();
  const natureComparisons: OffenseNatureComparison[] = myNatureCandidates.map((candidate) => {
    const modKey =
      move.id === 'bodypress'
        ? `${getNatureStatModifier(candidate.nature, statKey)}:${getNatureStatModifier(candidate.nature, 'def')}`
        : `${getNatureStatModifier(candidate.nature, statKey)}`;

    let cached = evalCache.get(modKey);
    if (!cached) {
      const candStats = calculateLevel50Stats(
        myEffectiveDex.baseStats,
        {
          hp: 0,
          atk: statKey === 'atk' ? safeSp : 0,
          def: myOtherDefSp,
          spa: statKey === 'spa' ? safeSp : 0,
          spd: 0,
          spe: 0,
        },
        candidate.nature
      );
      let ohkoCount = 0;
      let twoHkoOrBetterCount = 0;
      for (const rt of resolvedTargets) {
        const res = calculateDamage({
          move,
          attackerPokemonId: myPokemonId,
          attackerTypes: myEffectiveDex.types,
          attackerStats: candStats,
          attackerItemId: myItemId,
          attackerAbilityId: myAbilityId,
          defenderTypes: rt.dex.types,
          defenderStats: rt.defInfo.stats,
          defenderAtkStat: rt.defInfo.stats.atk,
          defenderItemId: rt.defInfo.itemId,
          defenderIsMegaStone: Boolean(rt.defInfo.itemId && reference.items[rt.defInfo.itemId]?.isMegaStone),
          defenderAbilityId: rt.defAbilityId,
          conditions,
          typeChart: reference.typeChart,
        });
        if (res.tier === 'ohko') ohkoCount++;
        if (res.twoHkoChance >= 100) twoHkoOrBetterCount++;
      }
      cached = {
        statValue: candStats[effectiveOffKey],
        ohkoCount,
        twoHkoOrBetterCount,
      };
      evalCache.set(modKey, cached);
    }

    return {
      candidate,
      statValue: cached.statValue,
      ohkoCount: cached.ohkoCount,
      twoHkoOrBetterCount: cached.twoHkoOrBetterCount,
      deltaOhko: cached.ohkoCount - curOhko,
      delta2hko: cached.twoHkoOrBetterCount - cur2hko,
    };
  });

  return {
    statValue: attackerStatsBySp[safeSp][statKey],
    ohko,
    ohkoRoll,
    twoHko,
    other,
    guaranteedOhkoCount: curOhko,
    guaranteed2hkoOrBetterCount: cur2hko,
    minSpForCurrentTier,
    maxReachableOhkoCount: maxOhko,
    maxReachable2hkoOrBetterCount: max2hko,
    minSpForMaxReachable,
    nextBreakpoint,
    natureComparisons,
  };
}

export type AttackerOffenseMode = 'meta' | 'max';

export interface DefenseBenchmark {
  key: string;
  pokemonId: string;
  formId: string;
  name: string;
  rank: number | null;
  isMega: boolean;
  isMirror: boolean;
  move: MoveEntry;
  moveUsage: number;
  attackerStatLabel: string;
  attackerItemName: string | null;
  damage: DamageResult;
  minSpToSurvive1: number | null;
  minSpToSurvive2: number | null;
}

export interface DefenseNatureComparison {
  candidate: MyPopularNatureCandidate;
  statValue: number;
  survive1Count: number;
  survive2Count: number;
  deltaSurvive1: number;
  deltaSurvive2: number;
}

export interface DefenseAnalysis {
  rawStatValue: number;
  effectiveStatValue: number;
  myHp: number;
  ohkoDanger: DefenseBenchmark[];
  ohkoRollDanger: DefenseBenchmark[];
  survives1: DefenseBenchmark[];
  survives2: DefenseBenchmark[];
  survive1Count: number;
  survive2Count: number;
  minSpForCurrentTier: number;
  maxReachableSurvive1Count: number;
  maxReachableSurvive2Count: number;
  minSpForMaxReachable: number;
  nextBreakpoint: {
    sp: number;
    statValue: number;
    kind: 'survive1' | 'survive2';
    newlySurvived: DefenseBenchmark[];
  } | null;
  natureComparisons: DefenseNatureComparison[];
}

interface ResolvedAttackerSpec {
  stats: { atk: number; def: number; spa: number };
  label: string;
  itemId: string | null;
  itemName: string | null;
  keySuffix: string;
}

function resolveAttackerOffenseVariants(
  dex: PokedexEntry,
  pokemonId: string,
  formatData: FormatData,
  reference: ChampionsReferenceData,
  statKey: 'def' | 'spd',
  mode: AttackerOffenseMode,
  includeOppItems: boolean,
  isMega: boolean,
  megaItemId: string | null
): ResolvedAttackerSpec[] {
  const usage = formatData.pokemon[pokemonId];
  let itemId: string | null = isMega ? megaItemId : null;
  let itemName: string | null = null;

  if (!isMega && includeOppItems && usage?.items) {
    const offItem = usage.items.find(
      (i) =>
        i.usage >= 15 &&
        ((statKey === 'def' && (i.id === 'choiceband' || i.id === 'muscleband')) ||
          (statKey === 'spd' && (i.id === 'choicespecs' || i.id === 'wiseglasses')) ||
          i.id === 'lifeorb' ||
          i.id === 'expertbelt' ||
          i.id === 'lightball' ||
          i.id === 'flameorb' ||
          i.id === 'toxicorb' ||
          i.id in TYPE_BOOST_ITEMS)
    );
    if (offItem) {
      itemId = offItem.id;
      itemName = reference.items[offItem.id]?.name ?? offItem.name;
    }
  }

  if (mode === 'max') {
    const nat: NatureEntry =
      statKey === 'def'
        ? { id: 'adamant', name: 'Adamant', plus: 'atk', minus: 'spa' }
        : { id: 'modest', name: 'Modest', plus: 'spa', minus: 'atk' };
    const st = calculateLevel50Stats(
      dex.baseStats,
      {
        hp: 0,
        atk: statKey === 'def' ? SP_STAT_MAX : 0,
        def: statKey === 'def' ? SP_STAT_MAX : 0,
        spa: statKey === 'spd' ? SP_STAT_MAX : 0,
        spd: 0,
        spe: 0,
      },
      nat
    );
    return [
      {
        stats: { atk: st.atk, def: st.def, spa: st.spa },
        label: statKey === 'def' ? '+Atk · 32 SP' : '+SpA · 32 SP',
        itemId,
        itemName,
        keySuffix: 'max',
      },
    ];
  }

  const relevantOffStat: 'atk' | 'spa' = statKey === 'def' ? 'atk' : 'spa';
  const variants = getOpponentPopularNatureVariants(
    usage,
    reference,
    relevantOffStat,
    EMPTY_SP
  );

  return variants.map((v) => {
    const st = calculateLevel50Stats(dex.baseStats, v.sp, v.nature);
    const modTag =
      v.mod === 1
        ? statKey === 'def'
          ? ' (+Atk)'
          : ' (+SpA)'
        : v.mod === -1
        ? statKey === 'def'
          ? ' (−Atk)'
          : ' (−SpA)'
        : '';
    const usageTag = v.isMultiVariant ? ` ${v.usage}%` : '';
    const spVal = statKey === 'def' ? v.sp.atk : v.sp.spa;
    const offLabel = `${v.nature.name}${modTag}${usageTag} · ${spVal} ${
      statKey === 'def' ? 'Atk' : 'SpA'
    } SP`;

    return {
      stats: { atk: st.atk, def: st.def, spa: st.spa },
      label: offLabel,
      itemId,
      itemName,
      keySuffix: v.keySuffix,
    };
  });
}

export interface AnalyzeDefenseParams {
  statKey: 'def' | 'spd';
  myPokemonId: string;
  myEffectiveDex: PokedexEntry;
  myNature: NatureEntry | null;
  mySp: StatBlock;
  myItemId: string | null;
  myAbilityId: string | null;
  format: BattleFormat;
  weather: WeatherType;
  terrain: TerrainType;
  attackerStage: StatStage;
  attackerBurned: boolean;
  defenderScreen: boolean;
  doublesSpread: boolean;
  attackerOffenseMode: AttackerOffenseMode;
  includeOppItems: boolean;
  topN: number | null;
  reference: ChampionsReferenceData;
  formatData: FormatData;
  myNatureCandidates?: MyPopularNatureCandidate[];
}

export function analyzeDefense({
  statKey,
  myPokemonId,
  myEffectiveDex,
  myNature,
  mySp,
  myItemId,
  myAbilityId,
  format,
  weather,
  terrain,
  attackerStage,
  attackerBurned,
  defenderScreen,
  doublesSpread,
  attackerOffenseMode,
  includeOppItems,
  topN,
  reference,
  formatData,
  myNatureCandidates = [],
}: AnalyzeDefenseParams): DefenseAnalysis {
  const safeSp = Math.max(0, Math.min(SP_STAT_MAX, mySp[statKey]));

  const defenderStatsBySp = Array.from({ length: SP_STAT_MAX + 1 }, (_, sp) =>
    calculateLevel50Stats(
      myEffectiveDex.baseStats,
      {
        ...mySp,
        [statKey]: sp,
      },
      myNature
    )
  );

  const curDefStats = defenderStatsBySp[safeSp];
  const rawStatValue = curDefStats[statKey];
  let effectiveStatValue = rawStatValue;
  if (statKey === 'spd' && myItemId === 'assaultvest') {
    effectiveStatValue = Math.floor((effectiveStatValue * 3) / 2);
  }
  if (myItemId === 'eviolite') {
    effectiveStatValue = Math.floor((effectiveStatValue * 3) / 2);
  }
  if (statKey === 'def' && weather === 'snow' && myEffectiveDex.types.includes('Ice')) {
    effectiveStatValue = Math.floor((effectiveStatValue * 3) / 2);
  }
  if (statKey === 'spd' && weather === 'sand' && myEffectiveDex.types.includes('Rock')) {
    effectiveStatValue = Math.floor((effectiveStatValue * 3) / 2);
  }

  const rankings = topN !== null ? formatData.rankings.slice(0, topN) : formatData.rankings;
  const benchmarks: DefenseBenchmark[] = [];
  const evalEntries: Array<{
    attackerDex: PokedexEntry;
    atkAbilityId: string | null;
    atkInfo: ResolvedAttackerSpec;
    bestMove: MoveEntry;
    moveConditions: DamageConditions;
  }> = [];
  const survive1BySp = new Array<number>(SP_STAT_MAX + 1).fill(0);
  const survive2BySp = new Array<number>(SP_STAT_MAX + 1).fill(0);

  for (const r of rankings) {
    const usage = formatData.pokemon[r.id];
    const baseDex = reference.pokedex[r.id];
    if (!baseDex || !usage) continue;

    // Candidate qualifying moves for this opponent
    const candidateMoves: Array<{ move: MoveEntry; usage: number }> = [];
    for (const um of usage.moves) {
      if (um.usage < 5) continue;
      const mv = reference.moves[um.id];
      if (!mv || mv.basePower <= 0 || mv.category === 'Status') continue;
      const hitsDef = mv.category === 'Physical' || PSYSHOCK_MOVES.has(mv.id);
      if ((statKey === 'def' && hitsDef) || (statKey === 'spd' && !hitsDef)) {
        candidateMoves.push({ move: mv, usage: um.usage });
      }
    }
    if (candidateMoves.length === 0) continue;

    const isMirror = r.id === myPokemonId;

    const attackers: Array<{
      dex: PokedexEntry;
      isMega: boolean;
      megaItemId: string | null;
      key: string;
    }> = [];

    let totalMegaUsage = 0;
    for (const mega of baseDex.megaForms) {
      const megaDex = reference.pokedex[mega.formId];
      if (!megaDex) continue;
      const megaUsage = usage.items.find((i) => i.id === mega.itemId)?.usage ?? 0;
      totalMegaUsage += megaUsage;
      if (megaUsage >= 5) {
        attackers.push({
          dex: megaDex,
          isMega: true,
          megaItemId: mega.itemId,
          key: `${mega.formId}:mega`,
        });
      }
    }
    if (totalMegaUsage < 90) {
      attackers.push({
        dex: baseDex,
        isMega: false,
        megaItemId: null,
        key: `${r.id}:base`,
      });
    }

    for (const a of attackers) {
      const atkAbilityId = a.isMega && a.dex.abilities['0']
        ? toId(a.dex.abilities['0'])
        : getDefenderAbilityId(a.dex, r.id, formatData);

      const atkVariants = resolveAttackerOffenseVariants(
        a.dex,
        r.id,
        formatData,
        reference,
        statKey,
        attackerOffenseMode,
        includeOppItems,
        a.isMega,
        a.megaItemId
      );

      for (const atkInfo of atkVariants) {
        // Pick the highest-threat move against our current stats
        let bestMove = candidateMoves[0];
        let bestDmg: DamageResult | null = null;
        for (const cm of candidateMoves) {
          const res = calculateDamage({
            move: cm.move,
            attackerPokemonId: r.id,
            attackerTypes: a.dex.types,
            attackerStats: atkInfo.stats,
            attackerItemId: atkInfo.itemId,
            attackerAbilityId: atkAbilityId,
            defenderTypes: myEffectiveDex.types,
            defenderStats: curDefStats,
            defenderItemId: myItemId,
            defenderAbilityId: myAbilityId,
            conditions: {
              format,
              weather,
              terrain,
              attackerStage,
              isSpread:
                doublesSpread &&
                format === 'doubles' &&
                (isSpreadMove(cm.move) ||
                  (cm.move.id === 'expandingforce' &&
                    isGrounded(a.dex.types, atkAbilityId) &&
                    terrain === 'psychic')),
              helpingHand: false,
              attackerBurned,
              defenderScreen,
            },
            typeChart: reference.typeChart,
          });
          if (!bestDmg || res.maxPct > bestDmg.maxPct) {
            bestDmg = res;
            bestMove = cm;
          }
        }

        if (!bestDmg) continue;

        let minSpToSurvive1: number | null = null;
        let minSpToSurvive2: number | null = null;
        const moveConditions: DamageConditions = {
          format,
          weather,
          terrain,
          attackerStage,
          isSpread:
            doublesSpread &&
            format === 'doubles' &&
            (isSpreadMove(bestMove.move) ||
              (bestMove.move.id === 'expandingforce' &&
                isGrounded(a.dex.types, atkAbilityId) &&
                terrain === 'psychic')),
          helpingHand: false,
          attackerBurned,
          defenderScreen,
        };

        for (let sp = 0; sp <= SP_STAT_MAX; sp++) {
          const res = calculateDamage({
            move: bestMove.move,
            attackerPokemonId: r.id,
            attackerTypes: a.dex.types,
            attackerStats: atkInfo.stats,
            attackerItemId: atkInfo.itemId,
            attackerAbilityId: atkAbilityId,
            defenderTypes: myEffectiveDex.types,
            defenderStats: defenderStatsBySp[sp],
            defenderItemId: myItemId,
            defenderAbilityId: myAbilityId,
            conditions: moveConditions,
            typeChart: reference.typeChart,
          });

          if (res.ohkoChance === 0) {
            survive1BySp[sp]++;
            if (minSpToSurvive1 === null) minSpToSurvive1 = sp;
          }
          if (res.twoHkoChance === 0) {
            survive2BySp[sp]++;
            if (minSpToSurvive2 === null) minSpToSurvive2 = sp;
          }
        }

        evalEntries.push({
          attackerDex: a.dex,
          atkAbilityId,
          atkInfo,
          bestMove: bestMove.move,
          moveConditions,
        });

        benchmarks.push({
          key: `${a.key}:${atkInfo.keySuffix}`,
          pokemonId: r.id,
          formId: a.dex.id,
          name: a.dex.name,
          rank: r.rank,
          isMega: a.isMega,
          isMirror,
          move: bestMove.move,
          moveUsage: bestMove.usage,
          attackerStatLabel: atkInfo.label,
          attackerItemName: atkInfo.itemName,
          damage: bestDmg,
          minSpToSurvive1,
          minSpToSurvive2,
        });
      }
    }
  }

  const ohkoDanger = benchmarks
    .filter((b) => b.damage.tier === 'ohko')
    .sort((a, b) => a.damage.minPct - b.damage.minPct);
  const ohkoRollDanger = benchmarks
    .filter((b) => b.damage.tier === 'ohko-roll')
    .sort((a, b) => a.damage.ohkoChance - b.damage.ohkoChance || a.damage.maxPct - b.damage.maxPct);
  const survives1 = benchmarks
    .filter((b) => b.damage.ohkoChance === 0 && b.damage.twoHkoChance > 0)
    .sort((a, b) => b.damage.maxPct - a.damage.maxPct);
  const survives2 = benchmarks
    .filter((b) => b.damage.twoHkoChance === 0)
    .sort((a, b) => b.damage.maxPct - a.damage.maxPct);

  const curSurv1 = survive1BySp[safeSp];
  const curSurv2 = survive2BySp[safeSp];
  let minSpForCurrentTier = safeSp;
  for (let sp = 0; sp <= safeSp; sp++) {
    if (survive1BySp[sp] >= curSurv1 && survive2BySp[sp] >= curSurv2) {
      minSpForCurrentTier = sp;
      break;
    }
  }

  const maxSurv1 = survive1BySp[SP_STAT_MAX];
  const maxSurv2 = survive2BySp[SP_STAT_MAX];
  let minSpForMaxReachable = SP_STAT_MAX;
  for (let sp = 0; sp <= SP_STAT_MAX; sp++) {
    if (survive1BySp[sp] >= maxSurv1 && survive2BySp[sp] >= maxSurv2) {
      minSpForMaxReachable = sp;
      break;
    }
  }

  let nextBreakpoint: DefenseAnalysis['nextBreakpoint'] = null;
  for (let sp = safeSp + 1; sp <= SP_STAT_MAX; sp++) {
    const newlySurv1 = benchmarks.filter((b) => b.minSpToSurvive1 === sp);
    if (newlySurv1.length > 0) {
      nextBreakpoint = {
        sp,
        statValue: defenderStatsBySp[sp][statKey],
        kind: 'survive1',
        newlySurvived: newlySurv1,
      };
      break;
    }
    const newlySurv2 = benchmarks.filter(
      (b) => b.minSpToSurvive2 === sp && b.minSpToSurvive1 !== sp
    );
    if (newlySurv2.length > 0) {
      nextBreakpoint = {
        sp,
        statValue: defenderStatsBySp[sp][statKey],
        kind: 'survive2',
        newlySurvived: newlySurv2,
      };
      break;
    }
  }

  // Cache nature comparisons by relevant defense stat modifier (at most 3 passes)
  const defEvalCache = new Map<1 | 0 | -1, { statValue: number; survive1Count: number; survive2Count: number }>();
  const natureComparisons: DefenseNatureComparison[] = myNatureCandidates.map((candidate) => {
    const mod = getNatureStatModifier(candidate.nature, statKey);
    let cached = defEvalCache.get(mod);
    if (!cached) {
      const candDefStats = calculateLevel50Stats(
        myEffectiveDex.baseStats,
        mySp,
        candidate.nature
      );
      let survive1Count = 0;
      let survive2Count = 0;
      for (const entry of evalEntries) {
        const res = calculateDamage({
          move: entry.bestMove,
          attackerTypes: entry.attackerDex.types,
          attackerStats: entry.atkInfo.stats,
          attackerItemId: entry.atkInfo.itemId,
          attackerAbilityId: entry.atkAbilityId,
          defenderTypes: myEffectiveDex.types,
          defenderStats: candDefStats,
          defenderItemId: myItemId,
          defenderAbilityId: myAbilityId,
          conditions: entry.moveConditions,
          typeChart: reference.typeChart,
        });
        if (res.ohkoChance === 0) survive1Count++;
        if (res.twoHkoChance === 0) survive2Count++;
      }
      cached = {
        statValue: candDefStats[statKey],
        survive1Count,
        survive2Count,
      };
      defEvalCache.set(mod, cached);
    }

    return {
      candidate,
      statValue: cached.statValue,
      survive1Count: cached.survive1Count,
      survive2Count: cached.survive2Count,
      deltaSurvive1: cached.survive1Count - curSurv1,
      deltaSurvive2: cached.survive2Count - curSurv2,
    };
  });

  return {
    rawStatValue,
    effectiveStatValue,
    myHp: curDefStats.hp,
    ohkoDanger,
    ohkoRollDanger,
    survives1,
    survives2,
    survive1Count: curSurv1,
    survive2Count: curSurv2,
    minSpForCurrentTier,
    maxReachableSurvive1Count: maxSurv1,
    maxReachableSurvive2Count: maxSurv2,
    minSpForMaxReachable,
    nextBreakpoint,
    natureComparisons,
  };
}
