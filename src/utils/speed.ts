import type {
  ChampionsReferenceData,
  FormatData,
  NatureEntry,
  PokedexEntry,
} from '../types/champions';
import { SP_STAT_MAX } from './pokemon';
import {
  getOpponentPopularNatureVariants,
  type MyPopularNatureCandidate,
} from './natures';

export type OpponentSpeedMode = 'max' | 'neutral32' | 'meta';

export interface SpeedModifiers {
  scarf: boolean;
  tailwind: boolean;
  ironBall?: boolean;
}

export interface SpeedBenchmark {
  key: string;
  pokemonId: string;
  formId: string;
  name: string;
  rank: number | null;
  baseSpe: number;
  rawSpe: number;
  effectiveSpe: number;
  isMega: boolean;
  isScarf: boolean;
  isMirror: boolean;
  scarfUsage?: number;
  megaUsage?: number;
  spreadLabel: string;
  minSpToOutspeed: number | null;
}

export interface SpeedAnalysis {
  myEffectiveSpe: number;
  maxPossibleSpe: number;
  faster: SpeedBenchmark[];
  tied: SpeedBenchmark[];
  slower: SpeedBenchmark[];
  maxReachableCount: number;
  minSpForMaxReachable: number;
  minSpForCurrentTier: number;
  nextBreakpoint: {
    sp: number;
    effectiveSpe: number;
    newlyOutsped: SpeedBenchmark[];
  } | null;
}

const PLUS_SPE_NATURE: NatureEntry = {
  id: 'timid',
  name: 'Timid',
  plus: 'spe',
  minus: 'atk',
};

const NEUTRAL_NATURE: NatureEntry = {
  id: 'hardy',
  name: 'Hardy',
  plus: null,
  minus: null,
};

export function calculateRawSpeed(
  baseSpe: number,
  spSpe: number,
  nature: NatureEntry | null
): number {
  const raw = baseSpe + 20 + spSpe;
  if (nature?.plus === 'spe' && nature.minus !== 'spe') {
    return Math.floor((raw * 11) / 10);
  }
  if (nature?.minus === 'spe' && nature.plus !== 'spe') {
    return Math.floor((raw * 9) / 10);
  }
  return raw;
}

export function applySpeedModifiers(rawSpe: number, mods: SpeedModifiers): number {
  let spe = rawSpe;
  if (mods.scarf && mods.tailwind && !mods.ironBall) {
    return rawSpe * 3;
  }
  if (mods.scarf) {
    spe = Math.floor((spe * 3) / 2);
  }
  if (mods.ironBall) {
    spe = Math.floor(spe / 2);
  }
  if (mods.tailwind) {
    spe *= 2;
  }
  return spe;
}

function getMinSpForTarget(myEffBySp: number[], targetEffSpe: number): number | null {
  for (let sp = 0; sp <= SP_STAT_MAX; sp++) {
    if (myEffBySp[sp] > targetEffSpe) {
      return sp;
    }
  }
  return null;
}

function resolveOpponentSpeedVariants(
  dex: PokedexEntry,
  pokemonId: string,
  formatData: FormatData,
  reference: ChampionsReferenceData,
  mode: OpponentSpeedMode
): Array<{ rawSpe: number; spreadLabel: string; keySuffix: string }> {
  const baseSpe = dex.baseStats.spe;

  if (mode === 'max') {
    return [
      {
        rawSpe: calculateRawSpeed(baseSpe, SP_STAT_MAX, PLUS_SPE_NATURE),
        spreadLabel: '+Vel · 32 SP',
        keySuffix: 'max',
      },
    ];
  }

  if (mode === 'neutral32') {
    return [
      {
        rawSpe: calculateRawSpeed(baseSpe, SP_STAT_MAX, NEUTRAL_NATURE),
        spreadLabel: 'Neutro · 32 SP',
        keySuffix: 'neut',
      },
    ];
  }

  // 'meta': all popular nature modifiers (>= 15% usage, grouped by +/0/-)
  const usage = formatData.pokemon[pokemonId];
  const variants = getOpponentPopularNatureVariants(usage, reference, 'spe', {
    hp: 0,
    atk: 0,
    def: 0,
    spa: 0,
    spd: 0,
    spe: SP_STAT_MAX,
  });

  return variants.map((v) => {
    const spSpe = v.sp.spe;
    const natMod = v.mod === 1 ? '+' : v.mod === -1 ? '−' : '';
    const usageTag = v.isMultiVariant ? ` ${v.usage}%` : '';
    return {
      rawSpe: calculateRawSpeed(baseSpe, spSpe, v.nature),
      spreadLabel: `${v.nature.name}${natMod ? ` (${natMod})` : ''}${usageTag} · ${spSpe} SP`,
      keySuffix: v.keySuffix,
    };
  });
}

export interface BuildSpeedBenchmarksParams {
  myPokemonId: string;
  myEffectiveBaseSpe: number;
  myNature: NatureEntry | null;
  myMods: SpeedModifiers;
  reference: ChampionsReferenceData;
  formatData: FormatData | null;
  mode: OpponentSpeedMode;
  topN: number | null;
  oppTailwind: boolean;
  includeOppScarf: boolean;
}

export function buildSpeedBenchmarks({
  myPokemonId,
  myEffectiveBaseSpe,
  myNature,
  myMods,
  reference,
  formatData,
  mode,
  topN,
  oppTailwind,
  includeOppScarf,
}: BuildSpeedBenchmarksParams): {
  benchmarks: SpeedBenchmark[];
  myEffBySp: number[];
} {
  const myEffBySp = Array.from({ length: SP_STAT_MAX + 1 }, (_, sp) =>
    applySpeedModifiers(calculateRawSpeed(myEffectiveBaseSpe, sp, myNature), myMods)
  );

  if (!formatData) {
    return { benchmarks: [], myEffBySp };
  }

  const rankings =
    topN !== null ? formatData.rankings.slice(0, topN) : formatData.rankings;
  const benchmarks: SpeedBenchmark[] = [];

  for (const r of rankings) {
    const usage = formatData.pokemon[r.id];
    const baseDex = reference.pokedex[r.id];
    if (!baseDex) continue;

    const isMirror = r.id === myPokemonId;

    // 1. Check Mega forms with >= 5% usage
    let totalMegaUsage = 0;
    for (const mega of baseDex.megaForms) {
      const megaDex = reference.pokedex[mega.formId];
      if (!megaDex) continue;
      const megaUsage = usage?.items.find((i) => i.id === mega.itemId)?.usage ?? 0;
      totalMegaUsage += megaUsage;
      if (megaUsage >= 5) {
        const variants = resolveOpponentSpeedVariants(
          megaDex,
          r.id,
          formatData,
          reference,
          mode
        );
        for (const v of variants) {
          const effSpe = applySpeedModifiers(v.rawSpe, {
            scarf: false,
            tailwind: oppTailwind,
          });
          benchmarks.push({
            key: `${mega.formId}:mega:${v.keySuffix}`,
            pokemonId: r.id,
            formId: mega.formId,
            name: megaDex.name,
            rank: r.rank,
            baseSpe: megaDex.baseStats.spe,
            rawSpe: v.rawSpe,
            effectiveSpe: effSpe,
            isMega: true,
            isScarf: false,
            isMirror,
            megaUsage,
            spreadLabel: v.spreadLabel,
            minSpToOutspeed: getMinSpForTarget(myEffBySp, effSpe),
          });
        }
      }
    }

    // 2. Include base form whenever it is not almost exclusively Mega (>= 90% Mega Stone usage)
    if (totalMegaUsage < 90) {
      const variants = resolveOpponentSpeedVariants(
        baseDex,
        r.id,
        formatData,
        reference,
        mode
      );
      for (const v of variants) {
        const effSpe = applySpeedModifiers(v.rawSpe, {
          scarf: false,
          tailwind: oppTailwind,
        });
        benchmarks.push({
          key: `${r.id}:base:${v.keySuffix}`,
          pokemonId: r.id,
          formId: baseDex.id,
          name: baseDex.name,
          rank: r.rank,
          baseSpe: baseDex.baseStats.spe,
          rawSpe: v.rawSpe,
          effectiveSpe: effSpe,
          isMega: false,
          isScarf: false,
          isMirror,
          spreadLabel: v.spreadLabel,
          minSpToOutspeed: getMinSpForTarget(myEffBySp, effSpe),
        });
      }

      // 3. Dedicated Choice Scarf benchmark if >= 5% usage
      if (includeOppScarf) {
        const scarfUsage =
          usage?.items.find((i) => i.id === 'choicescarf')?.usage ?? 0;
        if (scarfUsage >= 5) {
          for (const v of variants) {
            const scarfEffSpe = applySpeedModifiers(v.rawSpe, {
              scarf: true,
              tailwind: oppTailwind,
            });
            benchmarks.push({
              key: `${r.id}:scarf:${v.keySuffix}`,
              pokemonId: r.id,
              formId: baseDex.id,
              name: baseDex.name,
              rank: r.rank,
              baseSpe: baseDex.baseStats.spe,
              rawSpe: v.rawSpe,
              effectiveSpe: scarfEffSpe,
              isMega: false,
              isScarf: true,
              isMirror,
              scarfUsage,
              spreadLabel: v.spreadLabel,
              minSpToOutspeed: getMinSpForTarget(myEffBySp, scarfEffSpe),
            });
          }
        }
      }
    }
  }

  return { benchmarks, myEffBySp };
}

function compareByRank(a: SpeedBenchmark, b: SpeedBenchmark): number {
  return (a.rank ?? 9999) - (b.rank ?? 9999) || a.name.localeCompare(b.name);
}

export function analyzeSpeedTiers(
  currentSpSpe: number,
  benchmarks: SpeedBenchmark[],
  myEffBySp: number[]
): SpeedAnalysis {
  const safeSp = Math.max(0, Math.min(SP_STAT_MAX, currentSpSpe));
  const myEffectiveSpe = myEffBySp[safeSp];
  const maxPossibleSpe = myEffBySp[SP_STAT_MAX];

  const faster: SpeedBenchmark[] = [];
  const tied: SpeedBenchmark[] = [];
  const slower: SpeedBenchmark[] = [];
  let maxReachableCount = 0;

  for (const b of benchmarks) {
    if (b.effectiveSpe < maxPossibleSpe) {
      maxReachableCount++;
    }
    if (b.effectiveSpe > myEffectiveSpe) {
      faster.push(b);
    } else if (b.effectiveSpe === myEffectiveSpe) {
      tied.push(b);
    } else {
      slower.push(b);
    }
  }

  faster.sort((a, b) => a.effectiveSpe - b.effectiveSpe || compareByRank(a, b));
  tied.sort(compareByRank);
  slower.sort((a, b) => b.effectiveSpe - a.effectiveSpe || compareByRank(a, b));

  // Minimum SP required to outspeed every reachable benchmark (at most 32)
  let minSpForMaxReachable = 0;
  for (let sp = 0; sp <= SP_STAT_MAX; sp++) {
    const count = benchmarks.reduce(
      (acc, b) => acc + (b.effectiveSpe < myEffBySp[sp] ? 1 : 0),
      0
    );
    if (count >= maxReachableCount) {
      minSpForMaxReachable = sp;
      break;
    }
  }

  // Minimum SP required to keep outspeeding the exact same count as right now
  let minSpForCurrentTier = safeSp;
  const currentSlowerCount = slower.length;
  for (let sp = 0; sp <= safeSp; sp++) {
    const count = benchmarks.reduce(
      (acc, b) => acc + (b.effectiveSpe < myEffBySp[sp] ? 1 : 0),
      0
    );
    if (count >= currentSlowerCount) {
      minSpForCurrentTier = sp;
      break;
    }
  }

  // Next SP breakpoint above currentSpSpe that overtakes at least one new Pokémon
  let nextBreakpoint: SpeedAnalysis['nextBreakpoint'] = null;
  for (let sp = safeSp + 1; sp <= SP_STAT_MAX; sp++) {
    const eff = myEffBySp[sp];
    const newlyOutsped = faster.filter((b) => b.effectiveSpe < eff);
    if (newlyOutsped.length > 0) {
      newlyOutsped.sort((a, b) => b.effectiveSpe - a.effectiveSpe || compareByRank(a, b));
      nextBreakpoint = {
        sp,
        effectiveSpe: eff,
        newlyOutsped,
      };
      break;
    }
  }

  return {
    myEffectiveSpe,
    maxPossibleSpe,
    faster,
    tied,
    slower,
    maxReachableCount,
    minSpForMaxReachable,
    minSpForCurrentTier,
    nextBreakpoint,
  };
}

export interface SpeedNatureComparison {
  candidate: MyPopularNatureCandidate;
  effectiveSpe: number;
  slowerCount: number;
  tiedCount: number;
  deltaSlower: number;
}

export interface CompareMySpeedNaturesParams {
  myEffectiveBaseSpe: number;
  currentSpSpe: number;
  currentNature: NatureEntry | null;
  myMods: SpeedModifiers;
  candidates: MyPopularNatureCandidate[];
  benchmarks: SpeedBenchmark[];
}

export function compareMySpeedNatures({
  myEffectiveBaseSpe,
  currentSpSpe,
  currentNature,
  myMods,
  candidates,
  benchmarks,
}: CompareMySpeedNaturesParams): SpeedNatureComparison[] {
  if (candidates.length === 0) return [];

  const currentEffSpe = applySpeedModifiers(
    calculateRawSpeed(myEffectiveBaseSpe, currentSpSpe, currentNature),
    myMods
  );
  const currentSlowerCount = benchmarks.reduce(
    (acc, b) => acc + (b.effectiveSpe < currentEffSpe ? 1 : 0),
    0
  );

  return candidates.map((candidate) => {
    const effectiveSpe = applySpeedModifiers(
      calculateRawSpeed(myEffectiveBaseSpe, currentSpSpe, candidate.nature),
      myMods
    );
    let slowerCount = 0;
    let tiedCount = 0;
    for (const b of benchmarks) {
      if (b.effectiveSpe < effectiveSpe) slowerCount++;
      else if (b.effectiveSpe === effectiveSpe) tiedCount++;
    }
    return {
      candidate,
      effectiveSpe,
      slowerCount,
      tiedCount,
      deltaSlower: slowerCount - currentSlowerCount,
    };
  });
}
