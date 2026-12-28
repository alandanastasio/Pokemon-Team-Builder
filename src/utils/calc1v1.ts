import type {
  BattleFormat,
  ChampionsReferenceData,
  FormatData,
  MoveEntry,
  StatBlock,
} from '../types/champions';
import type { TeamMember } from '../types/team';
import {
  calculateDamage,
  isGrounded,
  isSpreadMove,
  resolveEffectiveMoveType,
  type DamageResult,
  type StatStage,
  type TerrainType,
  type WeatherType,
} from './damage';
import {
  buildDefaultMember,
  calculateLevel50Stats,
  getEffectiveForm,
  toId,
} from './pokemon';
import { applySpeedModifiers } from './speed';

export interface CalcStages {
  atk: StatStage;
  def: StatStage;
  spa: StatStage;
  spd: StatStage;
  spe: StatStage;
}

export interface CalcSideState {
  pokemonId: string;
  itemId: string | null;
  abilityId: string | null;
  natureId: string | null;
  moves: [string, string, string, string];
  sp: StatBlock;
  stages: CalcStages;
  burned: boolean;
  tailwind: boolean;
  reflect: boolean;
  lightScreen: boolean;
  helpingHand: boolean;
  isCrit: boolean;
}

export interface CalcFieldState {
  weather: WeatherType;
  terrain: TerrainType;
  doublesSpread: boolean;
}

export interface MoveCalcEvaluation {
  slotIndex: number;
  move: MoveEntry | null;
  effectiveType: string | null;
  damage: DamageResult | null;
  koText: string;
  sentence: string;
  defenderHp: number;
}

export const ZERO_STAGES: CalcStages = {
  atk: 0,
  def: 0,
  spa: 0,
  spd: 0,
  spe: 0,
};

const PSYSHOCK_MOVES = new Set(['psyshock', 'psystrike', 'secretsword']);

export function createCalcSideFromMember(member: TeamMember): CalcSideState {
  return {
    pokemonId: member.pokemonId,
    itemId: member.itemId ?? null,
    abilityId: member.abilityId ?? null,
    natureId: member.natureId ?? null,
    moves: [
      member.moves[0] ?? '',
      member.moves[1] ?? '',
      member.moves[2] ?? '',
      member.moves[3] ?? '',
    ],
    sp: { ...member.sp },
    stages: { ...ZERO_STAGES },
    burned: false,
    tailwind: false,
    reflect: false,
    lightScreen: false,
    helpingHand: false,
    isCrit: false,
  };
}

export function createCalcSideFromPokemon(
  pokemonId: string,
  reference: ChampionsReferenceData,
  formatData: FormatData | null
): CalcSideState {
  const member = buildDefaultMember(pokemonId, reference, formatData);
  return createCalcSideFromMember(member);
}

export function computeEffectiveSpeedForCalc(
  side: CalcSideState,
  reference: ChampionsReferenceData,
  field?: CalcFieldState
): number {
  const { effective, isMegaActive } = getEffectiveForm(
    reference.pokedex,
    side.pokemonId,
    side.itemId
  );
  if (!effective) return 0;
  const nature = side.natureId ? reference.natures[side.natureId] ?? null : null;
  const stats = calculateLevel50Stats(effective.baseStats, side.sp, nature);
  const stage = side.stages.spe;
  let spe = stats.spe;
  if (stage > 0) {
    spe = Math.floor((spe * (2 + stage)) / 2);
  } else if (stage < 0) {
    spe = Math.floor((spe * 2) / (2 - stage));
  }

  const effectiveAbilityId =
    isMegaActive && effective.abilities['0']
      ? toId(effective.abilities['0'])
      : side.abilityId;
  if (effectiveAbilityId === 'slowstart') {
    spe = Math.floor(spe / 2);
  }
  if (
    effectiveAbilityId === 'quickfeet' &&
    (side.burned || side.itemId === 'flameorb' || side.itemId === 'toxicorb')
  ) {
    spe = Math.floor((spe * 3) / 2);
  }
  if (
    field &&
    ((effectiveAbilityId === 'swiftswim' && field.weather === 'rain') ||
      (effectiveAbilityId === 'chlorophyll' && field.weather === 'sun') ||
      (effectiveAbilityId === 'sandrush' && field.weather === 'sand') ||
      (effectiveAbilityId === 'slushrush' && field.weather === 'snow') ||
      (effectiveAbilityId === 'surgesurfer' && field.terrain === 'electric'))
  ) {
    spe *= 2;
  }

  return applySpeedModifiers(spe, {
    scarf: side.itemId === 'choicescarf',
    tailwind: side.tailwind,
    ironBall: side.itemId === 'ironball',
  });
}

export function formatKoSummary(result: DamageResult, defenderHp: number): string {
  if (result.tier === 'immune') return 'Sin efecto (Inmune)';
  if (result.sashTriggered) {
    if (result.minDmg >= defenderHp) return '2HKO (Focus Sash)';
    return result.twoHkoChance >= 100
      ? '2HKO garantizado (Focus Sash)'
      : `${result.twoHkoChance.toFixed(1)}% 2HKO (Focus Sash)`;
  }
  if (result.ohkoChance >= 100) return 'OHKO garantizado';
  if (result.ohkoChance > 0) {
    return `${result.ohkoChance.toFixed(1)}% prob. de OHKO`;
  }
  if (result.twoHkoChance >= 100) return '2HKO garantizado';
  if (result.twoHkoChance > 0) {
    return `${result.twoHkoChance.toFixed(1)}% prob. de 2HKO`;
  }
  const minHits = result.maxDmg > 0 ? Math.ceil(defenderHp / result.maxDmg) : 99;
  const maxHits = result.minDmg > 0 ? Math.ceil(defenderHp / result.minDmg) : 99;
  if (minHits === maxHits) return `${minHits}HKO garantizado`;
  return `${minHits}–${maxHits}HKO`;
}

export function evaluateSideMoves(
  attacker: CalcSideState,
  defender: CalcSideState,
  format: BattleFormat,
  field: CalcFieldState,
  reference: ChampionsReferenceData
): MoveCalcEvaluation[] {
  const atkForm = getEffectiveForm(
    reference.pokedex,
    attacker.pokemonId,
    attacker.itemId
  );
  const defForm = getEffectiveForm(
    reference.pokedex,
    defender.pokemonId,
    defender.itemId
  );

  const atkDex = atkForm.effective;
  const defDex = defForm.effective;
  if (!atkDex || !defDex) {
    return [0, 1, 2, 3].map((slotIndex) => ({
      slotIndex,
      move: null,
      effectiveType: null,
      damage: null,
      koText: '—',
      sentence: 'Seleccioná ambos Pokémon para calcular.',
      defenderHp: 0,
    }));
  }

  const atkNature = attacker.natureId
    ? reference.natures[attacker.natureId] ?? null
    : null;
  const defNature = defender.natureId
    ? reference.natures[defender.natureId] ?? null
    : null;

  const atkStats = calculateLevel50Stats(atkDex.baseStats, attacker.sp, atkNature);
  const defStats = calculateLevel50Stats(defDex.baseStats, defender.sp, defNature);

  const atkAbilityId =
    atkForm.isMegaActive && atkDex.abilities['0']
      ? toId(atkDex.abilities['0'])
      : attacker.abilityId;
  const defAbilityId =
    defForm.isMegaActive && defDex.abilities['0']
      ? toId(defDex.abilities['0'])
      : defender.abilityId;

  const atkItemName = attacker.itemId
    ? reference.items[attacker.itemId]?.name ?? null
    : null;
  const defItemName = defender.itemId
    ? reference.items[defender.itemId]?.name ?? null
    : null;

  const atkNatPrefix =
    atkNature && atkNature.plus && atkNature.minus
      ? `${atkNature.name} `
      : '';
  const defNatPrefix =
    defNature && defNature.plus && defNature.minus
      ? `${defNature.name} `
      : '';

  const attackerGrounded = isGrounded(atkDex.types, atkAbilityId, attacker.itemId);
  const attackerPositiveStageSum =
    Math.max(0, attacker.stages.atk) +
    Math.max(0, attacker.stages.def) +
    Math.max(0, attacker.stages.spa) +
    Math.max(0, attacker.stages.spd) +
    Math.max(0, attacker.stages.spe);
  const defenderIsMegaStone = Boolean(
    defender.itemId && reference.items[defender.itemId]?.isMegaStone
  );

  return attacker.moves.map((moveId, slotIndex) => {
    const move = moveId ? reference.moves[moveId] ?? null : null;
    if (!move || move.category === 'Status' || (move.basePower <= 0 && move.id !== 'foulplay')) {
      return {
        slotIndex,
        move,
        effectiveType: move
          ? resolveEffectiveMoveType(move, atkAbilityId, field.weather, field.terrain, attackerGrounded).type
          : null,
        damage: null,
        koText: move ? 'Estado' : '—',
        sentence: move
          ? `${atkDex.name} · ${move.name} es un movimiento de estado (sin daño directo).`
          : 'Slot de movimiento vacío.',
        defenderHp: defStats.hp,
      };
    }

    const isPhysical = move.category === 'Physical';
    const usesDef = isPhysical || PSYSHOCK_MOVES.has(move.id);
    const attackerStage: StatStage =
      move.id === 'bodypress'
        ? attacker.stages.def
        : isPhysical
        ? attacker.stages.atk
        : attacker.stages.spa;
    const defenderStage: StatStage = usesDef
      ? defender.stages.def
      : defender.stages.spd;
    const defenderScreen = usesDef ? defender.reflect : defender.lightScreen;
    const isExpandingForceSpread =
      move.id === 'expandingforce' && attackerGrounded && field.terrain === 'psychic';

    const damage = calculateDamage({
      move,
      attackerPokemonId: attacker.pokemonId,
      attackerTypes: atkDex.types,
      attackerStats: atkStats,
      attackerItemId: attacker.itemId,
      attackerAbilityId: atkAbilityId,
      defenderTypes: defDex.types,
      defenderStats: defStats,
      defenderAtkStat: defStats.atk,
      defenderItemId: defender.itemId,
      defenderIsMegaStone,
      defenderAbilityId: defAbilityId,
      conditions: {
        format,
        weather: field.weather,
        terrain: field.terrain,
        attackerStage,
        defenderStage,
        defenderAtkStage: defender.stages.atk,
        attackerPositiveStageSum,
        isSpread:
          field.doublesSpread &&
          format === 'doubles' &&
          (isSpreadMove(move) || isExpandingForceSpread),
        helpingHand: attacker.helpingHand,
        attackerBurned: attacker.burned,
        defenderBurned: defender.burned,
        defenderScreen,
        isCrit: attacker.isCrit,
      },
      typeChart: reference.typeChart,
    });

    const koText = formatKoSummary(damage, defStats.hp);
    const atkStatKey =
      move.id === 'bodypress' ? 'def' : isPhysical ? 'atk' : 'spa';
    const atkStatLabel =
      move.id === 'bodypress' ? 'Def' : isPhysical ? 'Atk' : 'SpA';
    const defStatKey = usesDef ? 'def' : 'spd';
    const defStatLabel = usesDef ? 'Def' : 'SpD';

    const stageTag =
      attackerStage !== 0
        ? `${attackerStage > 0 ? '+' : ''}${attackerStage} `
        : '';
    const defStageTag =
      defenderStage !== 0
        ? `${defenderStage > 0 ? '+' : ''}${defenderStage} `
        : '';
    const critTag = attacker.isCrit ? ' (Crítico)' : '';

    const atkItemTag = atkItemName ? `${atkItemName} ` : '';
    const defItemTag = defItemName ? `${defItemName} ` : '';

    const sentence = `${stageTag}${attacker.sp[atkStatKey]} ${atkStatLabel} ${atkNatPrefix}${atkItemTag}${atkDex.name} ${move.name}${critTag} vs. ${defender.sp.hp} HP / ${defStageTag}${defender.sp[defStatKey]} ${defStatLabel} ${defNatPrefix}${defItemTag}${defDex.name}: ${damage.minDmg}–${damage.maxDmg} (${damage.minPct.toFixed(1)}% – ${damage.maxPct.toFixed(1)}%) — ${koText}`;

    return {
      slotIndex,
      move,
      effectiveType: resolveEffectiveMoveType(
        move,
        atkAbilityId,
        field.weather,
        field.terrain,
        attackerGrounded
      ).type,
      damage,
      koText,
      sentence,
      defenderHp: defStats.hp,
    };
  });
}
