import type {
  ChampionsReferenceData,
  FormatData,
  NatureEntry,
  PokemonUsageData,
  SpreadUsage,
  StatBlock,
  StatKey,
} from '../types/champions';

export const POPULAR_OPPONENT_NATURE_MIN_USAGE = 15;
export const POPULAR_MY_NATURE_MIN_USAGE = 5;

const NEUTRAL_NATURE: NatureEntry = {
  id: 'hardy',
  name: 'Hardy',
  plus: null,
  minus: null,
};

export function getNatureStatModifier(
  nature: NatureEntry | null,
  statKey: StatKey
): 1 | 0 | -1 {
  if (nature?.plus === statKey && nature.minus !== statKey) return 1;
  if (nature?.minus === statKey && nature.plus !== statKey) return -1;
  return 0;
}

export function pickSpreadForNature(
  spreads: SpreadUsage[] | undefined,
  nature: NatureEntry | null,
  fallbackSp: StatBlock
): StatBlock {
  if (!spreads || spreads.length === 0) {
    return { ...fallbackSp };
  }

  if (nature?.minus === 'spe') {
    const plusKey = nature.plus && nature.plus !== 'spe' ? nature.plus : null;
    const matchBoth = plusKey
      ? spreads.find((s) => s.sp.spe === 0 && s.sp[plusKey] > 0)
      : undefined;
    if (matchBoth) return { ...matchBoth.sp };

    const matchZeroSpe = spreads.find((s) => s.sp.spe === 0);
    if (matchZeroSpe) return { ...matchZeroSpe.sp };

    return { ...spreads[0].sp };
  }

  if (nature?.plus) {
    const plusKey = nature.plus;
    const matchPlus = spreads.find((s) => s.sp[plusKey] > 0);
    if (matchPlus) return { ...matchPlus.sp };
  }

  return { ...spreads[0].sp };
}

export interface OpponentNatureVariant {
  nature: NatureEntry;
  mod: 1 | 0 | -1;
  usage: number;
  natureNames: string[];
  sp: StatBlock;
  keySuffix: 'plus' | 'neut' | 'minus';
  isMultiVariant: boolean;
}

export function getOpponentPopularNatureVariants(
  usage: PokemonUsageData | undefined,
  reference: ChampionsReferenceData,
  statKey: StatKey,
  fallbackSp: StatBlock,
  minUsage = POPULAR_OPPONENT_NATURE_MIN_USAGE
): OpponentNatureVariant[] {
  const validNatures = (usage?.natures ?? []).filter(
    (n) => n.id in reference.natures
  );

  if (validNatures.length === 0) {
    return [
      {
        nature: NEUTRAL_NATURE,
        mod: 0,
        usage: 0,
        natureNames: [NEUTRAL_NATURE.name],
        sp: pickSpreadForNature(usage?.spreads, NEUTRAL_NATURE, fallbackSp),
        keySuffix: 'neut',
        isMultiVariant: false,
      },
    ];
  }

  const selected = validNatures.filter(
    (n, idx) => idx === 0 || n.usage >= minUsage
  );

  const grouped = new Map<
    1 | 0 | -1,
    { nature: NatureEntry; usage: number; natureNames: string[] }
  >();

  for (const entry of selected) {
    const nature = reference.natures[entry.id];
    const mod = getNatureStatModifier(nature, statKey);
    const existing = grouped.get(mod);
    if (existing) {
      existing.usage += entry.usage;
      existing.natureNames.push(nature.name);
    } else {
      grouped.set(mod, {
        nature,
        usage: entry.usage,
        natureNames: [nature.name],
      });
    }
  }

  const variants: OpponentNatureVariant[] = [];
  for (const [mod, group] of grouped.entries()) {
    const roundedUsage = Math.min(100, Math.round(group.usage * 10) / 10);
    variants.push({
      nature: group.nature,
      mod,
      usage: roundedUsage,
      natureNames: group.natureNames,
      sp: pickSpreadForNature(usage?.spreads, group.nature, fallbackSp),
      keySuffix: mod === 1 ? 'plus' : mod === -1 ? 'minus' : 'neut',
      isMultiVariant: false,
    });
  }

  const isMultiVariant = variants.length > 1;
  for (const v of variants) {
    v.isMultiVariant = isMultiVariant;
  }

  return variants;
}

export interface MyPopularNatureCandidate {
  nature: NatureEntry;
  usage: number | null;
  isCurrent: boolean;
}

export function getMyPopularNatures(
  pokemonId: string,
  currentNatureId: string | null | undefined,
  formatData: FormatData | null,
  reference: ChampionsReferenceData,
  minUsage = POPULAR_MY_NATURE_MIN_USAGE,
  maxCount = 4
): MyPopularNatureCandidate[] {
  const usageNatures = formatData?.pokemon[pokemonId]?.natures ?? [];
  const validNatures = usageNatures.filter((n) => n.id in reference.natures);

  const candidates: MyPopularNatureCandidate[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < validNatures.length && candidates.length < maxCount; i++) {
    const entry = validNatures[i];
    if (i > 0 && entry.usage < minUsage) continue;
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    candidates.push({
      nature: reference.natures[entry.id],
      usage: entry.usage,
      isCurrent: entry.id === currentNatureId,
    });
  }

  if (
    currentNatureId &&
    currentNatureId in reference.natures &&
    !seen.has(currentNatureId)
  ) {
    const match = validNatures.find((n) => n.id === currentNatureId);
    candidates.push({
      nature: reference.natures[currentNatureId],
      usage: match ? match.usage : null,
      isCurrent: true,
    });
  }

  return candidates;
}
