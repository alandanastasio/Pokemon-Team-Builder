import type { BattleFormat, StatBlock } from './champions';

export interface TeamMember {
  pokemonId: string;
  itemId?: string | null;
  abilityId?: string | null;
  natureId?: string | null;
  moves: string[];
  sp: StatBlock;
}

export interface Team {
  id: string;
  name: string;
  format: BattleFormat;
  members: TeamMember[];
  createdAt: string;
  updatedAt: string;
}
