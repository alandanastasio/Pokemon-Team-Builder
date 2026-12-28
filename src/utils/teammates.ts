import type { ChampionsReferenceData, FormatData } from '../types/champions';
import type { Team } from '../types/team';
import { getTypeEffectiveness } from './damage';
import { toId } from './pokemon';
import { analyzeTeam } from './teamAnalysis';

export type SuggestionSortMode = 'balanced' | 'meta' | 'synergy';

export interface TeammatePairing {
  memberId: string;
  memberName: string;
  rank: number;
}

export interface TeammateSuggestion {
  pokemonId: string;
  formId: string;
  name: string;
  rank: number | null;
  types: string[];
  isLikelyMega: boolean;
  topItemName: string | null;
  topMoves: string[];
  pairedWith: TeammatePairing[];
  metaScore: number;
  coversWeaknesses: string[];
  immunitiesToWeaknesses: string[];
  synergyScore: number;
  totalScore: number;
  addsExtraMega: boolean;
}

function getEffectiveDefenseMult(
  attackType: string,
  types: string[],
  abilityId: string | null,
  reference: ChampionsReferenceData
): number {
  let mult = getTypeEffectiveness(attackType, types, abilityId, reference.typeChart);
  if (mult > 0 && abilityId === 'thickfat' && (attackType === 'Fire' || attackType === 'Ice')) {
    mult *= 0.5;
  }
  if (mult > 0 && abilityId === 'dryskin' && attackType === 'Fire') {
    mult *= 1.25;
  }
  return mult;
}

export function computeTeammateSuggestions(
  team: Team,
  reference: ChampionsReferenceData,
  formatData: FormatData | null,
  sortMode: SuggestionSortMode = 'balanced'
): TeammateSuggestion[] {
  if (team.members.length === 0 || !formatData) {
    return [];
  }

  const existingIds = new Set(team.members.map((m) => m.pokemonId));
  const analysis = analyzeTeam(team, reference, formatData);
  const teamHasMega = analysis.members.some((m) => m.isMega);

  const weakWeight = new Map<string, number>();
  for (const row of analysis.defensiveRows) {
    if (row.status === 'critical') weakWeight.set(row.attackType, 3);
    else if (row.status === 'warning') weakWeight.set(row.attackType, 1.5);
  }

  // Gather co-occurrence pairings from each current team member
  const pairingsByCandidate = new Map<
    string,
    { pairedWith: TeammatePairing[]; metaScore: number }
  >();

  for (const member of team.members) {
    const memberUsage = formatData.pokemon[member.pokemonId];
    const memberName = reference.pokedex[member.pokemonId]?.name ?? member.pokemonId;
    if (!memberUsage?.teammates) continue;

    for (const tm of memberUsage.teammates) {
      if (existingIds.has(tm.id)) continue;
      if (!reference.pokedex[tm.id] || !formatData.pokemon[tm.id]) continue;

      const tmRank = tm.rank ?? 10;
      const entry = pairingsByCandidate.get(tm.id) ?? {
        pairedWith: [],
        metaScore: 0,
      };
      entry.pairedWith.push({
        memberId: member.pokemonId,
        memberName,
        rank: tmRank,
      });
      entry.metaScore += Math.max(1, 11 - tmRank);
      pairingsByCandidate.set(tm.id, entry);
    }
  }

  // Multi-member core bonus
  for (const entry of pairingsByCandidate.values()) {
    if (entry.pairedWith.length > 1) {
      entry.metaScore += (entry.pairedWith.length - 1) * 4;
    }
    entry.pairedWith.sort((a, b) => a.rank - b.rank);
  }

  // Build candidate ID set
  const candidateIds = new Set<string>(pairingsByCandidate.keys());

  // For synergy view, also consider Top 50 ladder Pokémon that cover >= 2 team weaknesses
  if (sortMode === 'synergy' && weakWeight.size > 0) {
    for (const r of formatData.rankings.slice(0, 50)) {
      if (existingIds.has(r.id) || candidateIds.has(r.id)) continue;
      if (reference.pokedex[r.id] && formatData.pokemon[r.id]) {
        candidateIds.add(r.id);
      }
    }
  }

  const results: TeammateSuggestion[] = [];

  for (const candId of candidateIds) {
    const baseDex = reference.pokedex[candId];
    const usage = formatData.pokemon[candId];
    if (!baseDex || !usage) continue;

    const pairingInfo = pairingsByCandidate.get(candId) ?? {
      pairedWith: [],
      metaScore: 0,
    };

    // Determine likely effective form (Mega if #1 item >= 50% is a Mega Stone)
    const topItem = usage.items[0];
    let effectiveDex = baseDex;
    let isLikelyMega = false;
    if (topItem && topItem.usage >= 50) {
      const megaRef = baseDex.megaForms.find((m) => m.itemId === topItem.id);
      if (megaRef && reference.pokedex[megaRef.formId]) {
        effectiveDex = reference.pokedex[megaRef.formId];
        isLikelyMega = true;
      }
    }

    const abilityId =
      isLikelyMega && effectiveDex.abilities['0']
        ? toId(effectiveDex.abilities['0'])
        : usage.abilities[0]?.id ?? null;

    // Evaluate how well this candidate covers current team weaknesses
    const coversWeaknesses: string[] = [];
    const immunitiesToWeaknesses: string[] = [];
    let synergyScore = 0;

    for (const [atkType, weight] of weakWeight.entries()) {
      const mult = getEffectiveDefenseMult(
        atkType,
        effectiveDex.types,
        abilityId,
        reference
      );
      if (mult === 0) {
        coversWeaknesses.push(atkType);
        immunitiesToWeaknesses.push(atkType);
        synergyScore += weight * 1.6;
      } else if (mult < 1) {
        coversWeaknesses.push(atkType);
        synergyScore += weight;
      }
    }

    // If pulled purely from Top 50 for synergy mode, require >= 2 covered weaknesses
    if (pairingInfo.pairedWith.length === 0 && coversWeaknesses.length < 2) {
      continue;
    }

    const addsExtraMega = teamHasMega && isLikelyMega;
    const megaPenalty = addsExtraMega ? 4 : 0;
    const totalScore = Math.max(0, pairingInfo.metaScore + synergyScore * 2.5 - megaPenalty);

    const topItemName = topItem
      ? (reference.items[topItem.id]?.name ?? topItem.name)
      : null;
    const topMoves = usage.moves.slice(0, 2).map((mv) => reference.moves[mv.id]?.name ?? mv.name);

    results.push({
      pokemonId: candId,
      formId: effectiveDex.id,
      name: effectiveDex.name,
      rank: usage.rank,
      types: effectiveDex.types,
      isLikelyMega,
      topItemName,
      topMoves,
      pairedWith: pairingInfo.pairedWith,
      metaScore: pairingInfo.metaScore,
      coversWeaknesses,
      immunitiesToWeaknesses,
      synergyScore,
      totalScore,
      addsExtraMega,
    });
  }

  results.sort((a, b) => {
    if (sortMode === 'meta') {
      return (
        b.metaScore - a.metaScore ||
        b.pairedWith.length - a.pairedWith.length ||
        (a.rank ?? 9999) - (b.rank ?? 9999)
      );
    }
    if (sortMode === 'synergy') {
      return (
        b.coversWeaknesses.length - a.coversWeaknesses.length ||
        b.synergyScore - a.synergyScore ||
        b.metaScore - a.metaScore ||
        (a.rank ?? 9999) - (b.rank ?? 9999)
      );
    }
    return (
      b.totalScore - a.totalScore ||
      b.metaScore - a.metaScore ||
      (a.rank ?? 9999) - (b.rank ?? 9999)
    );
  });

  return results;
}
