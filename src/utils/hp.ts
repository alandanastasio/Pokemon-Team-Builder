import type { NatureEntry, StatBlock } from '../types/champions';
import { calculateLevel50Stats, SP_STAT_MAX } from './pokemon';

export interface HpMagicPoint {
  sp: number;
  hp: number;
}

export interface HpMagicRule {
  id: 'leftovers' | 'lifeorb' | 'sitrus' | 'substitute' | 'residual' | 'regenerator';
  title: string;
  formula: string;
  description: string;
  isHighlighted: boolean;
  highlightReason?: string;
  matchesCurrent: boolean;
  currentEffect: string;
  points: HpMagicPoint[];
  nearestDown: HpMagicPoint | null;
  nearestUp: HpMagicPoint | null;
}

export type BulkMode = 'mixed' | 'physical' | 'special';

export interface BulkSnapshot {
  sp: { hp: number; def: number; spd: number };
  stats: { hp: number; def: number; spd: number };
  effectiveDef: number;
  effectiveSpd: number;
  physicalBulk: number;
  specialBulk: number;
  mixedBulk: number;
  score: number;
}

export interface BulkOptimizationResult {
  mode: BulkMode;
  budget: number;
  current: BulkSnapshot;
  optimal: BulkSnapshot;
  gainPercent: number;
  isAlreadyOptimal: boolean;
  itemDefenseNotes: string[];
}

const PINCH_BERRIES = new Set([
  'figyberry',
  'wikiberry',
  'magoberry',
  'aguavberry',
  'iapapaberry',
]);

function findPoints(
  baseHp: number,
  predicate: (hp: number) => boolean
): HpMagicPoint[] {
  if (baseHp === 1) return [];
  const points: HpMagicPoint[] = [];
  for (let sp = 0; sp <= SP_STAT_MAX; sp++) {
    const hp = baseHp + 75 + sp;
    if (predicate(hp)) {
      points.push({ sp, hp });
    }
  }
  return points;
}

function findNearest(
  points: HpMagicPoint[],
  currentSp: number
): { nearestDown: HpMagicPoint | null; nearestUp: HpMagicPoint | null } {
  let nearestDown: HpMagicPoint | null = null;
  let nearestUp: HpMagicPoint | null = null;
  for (const p of points) {
    if (p.sp < currentSp) {
      nearestDown = p;
    } else if (p.sp > currentSp && nearestUp === null) {
      nearestUp = p;
    }
  }
  return { nearestDown, nearestUp };
}

export interface AnalyzeHpMagicParams {
  baseHp: number;
  currentSpHp: number;
  itemId?: string | null;
  abilityId?: string | null;
  moves: string[];
}

export function analyzeHpMagicNumbers({
  baseHp,
  currentSpHp,
  itemId,
  abilityId,
  moves,
}: AnalyzeHpMagicParams): {
  currentHp: number;
  isOdd: boolean;
  rules: HpMagicRule[];
} {
  const currentHp = baseHp === 1 ? 1 : baseHp + 75 + currentSpHp;
  const isOdd = currentHp % 2 === 1;
  const moveSet = new Set(moves.filter(Boolean));

  const rules: HpMagicRule[] = [];

  // 1. Leftovers / Black Sludge / Grassy Terrain (16n)
  {
    const points = findPoints(baseHp, (hp) => hp % 16 === 0);
    const { nearestDown, nearestUp } = findNearest(points, currentSpHp);
    const isLeftovers = itemId === 'leftovers' || itemId === 'blacksludge';
    const isGrassy = abilityId === 'grassysurge' || moveSet.has('grassyterrain');
    const isHighlighted = isLeftovers || isGrassy;
    const highlightReason = isLeftovers
      ? itemId === 'blacksludge'
        ? 'Lodo Negro equipado'
        : 'Restos equipado'
      : isGrassy
      ? 'Campo de Hierba'
      : undefined;

    rules.push({
      id: 'leftovers',
      title: 'Leftovers / Grassy Terrain',
      formula: '16n',
      description: 'Maximiza la curación por turno (floor(PS / 16)).',
      isHighlighted,
      highlightReason,
      matchesCurrent: currentHp % 16 === 0,
      currentEffect: `Cura ${Math.floor(currentHp / 16)} PS/turno`,
      points,
      nearestDown,
      nearestUp,
    });
  }

  // 2. Life Orb (10n - 1)
  {
    const points = findPoints(baseHp, (hp) => hp % 10 === 9);
    const { nearestDown, nearestUp } = findNearest(points, currentSpHp);
    const isHighlighted = itemId === 'lifeorb';

    rules.push({
      id: 'lifeorb',
      title: 'Life Orb',
      formula: '10n − 1',
      description: 'Minimiza el daño de retroceso por ataque (floor(PS / 10)).',
      isHighlighted,
      highlightReason: isHighlighted ? 'Vidasfera equipada' : undefined,
      matchesCurrent: currentHp % 10 === 9,
      currentEffect: `Retroceso ${Math.floor(currentHp / 10)} PS/golpe`,
      points,
      nearestDown,
      nearestUp,
    });
  }

  // 3. Sitrus / Pinch Berries (4n)
  {
    const points = findPoints(baseHp, (hp) => hp % 4 === 0);
    const { nearestDown, nearestUp } = findNearest(points, currentSpHp);
    const isSitrus = itemId === 'sitrusberry';
    const isPinch = Boolean(itemId && PINCH_BERRIES.has(itemId));
    const isHighlighted = isSitrus || isPinch;

    rules.push({
      id: 'sitrus',
      title: 'Sitrus / Pinch Berries',
      formula: '4n',
      description: 'Optimiza la curación de bayas porcentuales.',
      isHighlighted,
      highlightReason: isSitrus
        ? 'Baya Sidra equipada'
        : isPinch
        ? 'Baya pinch equipada'
        : undefined,
      matchesCurrent: currentHp % 4 === 0,
      currentEffect: isPinch
        ? `Cura ${Math.floor(currentHp / 3)} PS (activa ≤${Math.floor(currentHp / 4)})`
        : `Cura ${Math.floor(currentHp / 4)} PS (activa ≤${Math.floor(currentHp / 2)})`,
      points,
      nearestDown,
      nearestUp,
    });
  }

  // 4. Substitute (4n + 1)
  {
    const points = findPoints(baseHp, (hp) => hp % 4 === 1);
    const { nearestDown, nearestUp } = findNearest(points, currentSpHp);
    const isHighlighted = moveSet.has('substitute');
    const matchesCurrent = currentHp % 4 === 1;

    rules.push({
      id: 'substitute',
      title: 'Substitute',
      formula: '4n + 1',
      description: 'Permite usar 4 sustitutos consecutivos quedando con 1 PS.',
      isHighlighted,
      highlightReason: isHighlighted ? 'Sustituto equipado' : undefined,
      matchesCurrent,
      currentEffect: `Costo ${Math.floor(currentHp / 4)} PS · ${
        matchesCurrent ? '4 usos → 1 PS' : 'máx. 3–4 usos'
      }`,
      points,
      nearestDown,
      nearestUp,
    });
  }

  // 5. Regenerator (3n) — only shown when ability is Regenerator
  if (abilityId === 'regenerator') {
    const points = findPoints(baseHp, (hp) => hp % 3 === 0);
    const { nearestDown, nearestUp } = findNearest(points, currentSpHp);

    rules.push({
      id: 'regenerator',
      title: 'Regenerator',
      formula: '3n',
      description: 'Maximiza la curación al cambiar de Pokémon (floor(PS / 3)).',
      isHighlighted: true,
      highlightReason: 'Habilidad Regeneración',
      matchesCurrent: currentHp % 3 === 0,
      currentEffect: `Cura ${Math.floor(currentHp / 3)} PS al cambiar`,
      points,
      nearestDown,
      nearestUp,
    });
  }

  // 6. Residual damage (16n - 1)
  {
    const points = findPoints(baseHp, (hp) => hp % 16 === 15);
    const { nearestDown, nearestUp } = findNearest(points, currentSpHp);

    rules.push({
      id: 'residual',
      title: 'Daño residual mínimo',
      formula: '16n − 1',
      description: 'Minimiza el daño porcentual de Arena, Quemadura y Veneno.',
      isHighlighted: false,
      matchesCurrent: currentHp % 16 === 15,
      currentEffect: `Arena/Quemadura ${Math.floor(currentHp / 16)} PS · Veneno ${Math.floor(
        currentHp / 8
      )} PS`,
      points,
      nearestDown,
      nearestUp,
    });
  }

  // Highlighted rules first, preserving deterministic order within each group
  rules.sort((a, b) => Number(b.isHighlighted) - Number(a.isHighlighted));

  return { currentHp, isOdd, rules };
}

function buildBulkSnapshot(
  baseStats: StatBlock,
  spHds: { hp: number; def: number; spd: number },
  nature: NatureEntry | null,
  hasAssaultVest: boolean,
  hasEviolite: boolean,
  mode: BulkMode
): BulkSnapshot {
  const fullSp: StatBlock = {
    hp: spHds.hp,
    atk: 0,
    def: spHds.def,
    spa: 0,
    spd: spHds.spd,
    spe: 0,
  };
  const stats = calculateLevel50Stats(baseStats, fullSp, nature);
  const effectiveDef = hasEviolite ? Math.floor((stats.def * 3) / 2) : stats.def;
  const effectiveSpd =
    hasAssaultVest || hasEviolite ? Math.floor((stats.spd * 3) / 2) : stats.spd;

  const physicalBulk = stats.hp * effectiveDef;
  const specialBulk = stats.hp * effectiveSpd;
  const mixedBulk = (stats.hp * 2 * effectiveDef * effectiveSpd) / (effectiveDef + effectiveSpd);

  const score =
    mode === 'physical'
      ? physicalBulk
      : mode === 'special'
      ? specialBulk
      : mixedBulk;

  return {
    sp: { ...spHds },
    stats: { hp: stats.hp, def: stats.def, spd: stats.spd },
    effectiveDef,
    effectiveSpd,
    physicalBulk,
    specialBulk,
    mixedBulk,
    score,
  };
}

export interface OptimizeBulkParams {
  baseStats: StatBlock;
  currentSp: StatBlock;
  nature: NatureEntry | null;
  itemId?: string | null;
  mode: BulkMode;
}

export function optimizeBulk({
  baseStats,
  currentSp,
  nature,
  itemId,
  mode,
}: OptimizeBulkParams): BulkOptimizationResult {
  const hasAssaultVest = itemId === 'assaultvest';
  const hasEviolite = itemId === 'eviolite';
  const itemDefenseNotes: string[] = [];
  if (hasAssaultVest) itemDefenseNotes.push('Assault Vest (SpD ×1.5)');
  if (hasEviolite) itemDefenseNotes.push('Eviolite (Def y SpD ×1.5)');

  const currentHds = {
    hp: currentSp.hp,
    def: currentSp.def,
    spd: currentSp.spd,
  };
  const current = buildBulkSnapshot(
    baseStats,
    currentHds,
    nature,
    hasAssaultVest,
    hasEviolite,
    mode
  );

  let budget = 0;
  let optimal = current;

  if (mode === 'physical') {
    budget = currentHds.hp + currentHds.def;
    const maxHp = Math.min(SP_STAT_MAX, budget);
    const minHp = Math.max(0, budget - SP_STAT_MAX);
    for (let hp = minHp; hp <= maxHp; hp++) {
      const def = budget - hp;
      const cand = buildBulkSnapshot(
        baseStats,
        { hp, def, spd: currentHds.spd },
        nature,
        hasAssaultVest,
        hasEviolite,
        mode
      );
      if (
        cand.score > optimal.score + 1e-6 ||
        (Math.abs(cand.score - optimal.score) <= 1e-6 &&
          cand.sp.hp > optimal.sp.hp)
      ) {
        optimal = cand;
      }
    }
  } else if (mode === 'special') {
    budget = currentHds.hp + currentHds.spd;
    const maxHp = Math.min(SP_STAT_MAX, budget);
    const minHp = Math.max(0, budget - SP_STAT_MAX);
    for (let hp = minHp; hp <= maxHp; hp++) {
      const spd = budget - hp;
      const cand = buildBulkSnapshot(
        baseStats,
        { hp, def: currentHds.def, spd },
        nature,
        hasAssaultVest,
        hasEviolite,
        mode
      );
      if (
        cand.score > optimal.score + 1e-6 ||
        (Math.abs(cand.score - optimal.score) <= 1e-6 &&
          cand.sp.hp > optimal.sp.hp)
      ) {
        optimal = cand;
      }
    }
  } else {
    budget = currentHds.hp + currentHds.def + currentHds.spd;
    const maxHp = Math.min(SP_STAT_MAX, budget);
    for (let hp = 0; hp <= maxHp; hp++) {
      const rem = budget - hp;
      if (rem > SP_STAT_MAX * 2) continue;
      const minDef = Math.max(0, rem - SP_STAT_MAX);
      const maxDef = Math.min(SP_STAT_MAX, rem);
      for (let def = minDef; def <= maxDef; def++) {
        const spd = rem - def;
        const cand = buildBulkSnapshot(
          baseStats,
          { hp, def, spd },
          nature,
          hasAssaultVest,
          hasEviolite,
          mode
        );
        if (
          cand.score > optimal.score + 1e-6 ||
          (Math.abs(cand.score - optimal.score) <= 1e-6 &&
            cand.sp.hp > optimal.sp.hp)
        ) {
          optimal = cand;
        }
      }
    }
  }

  const gainPercent =
    current.score > 0
      ? ((optimal.score - current.score) / current.score) * 100
      : 0;
  const isAlreadyOptimal = gainPercent < 0.05;

  return {
    mode,
    budget,
    current,
    optimal,
    gainPercent,
    isAlreadyOptimal,
    itemDefenseNotes,
  };
}
