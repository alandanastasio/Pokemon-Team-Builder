import type {
  ChampionsReferenceData,
  FormatData,
  MoveEntry,
  PokedexEntry,
  StatBlock,
} from '../types/champions';
import type { Team } from '../types/team';
import { getTypeEffectiveness, resolveEffectiveMoveType } from './damage';
import {
  calculateLevel50Stats,
  getEffectiveForm,
  SP_TOTAL_MAX,
  toId,
  totalSp,
} from './pokemon';
import { applySpeedModifiers } from './speed';

export interface TeamMemberSummary {
  slotIndex: number;
  pokemonId: string;
  formId: string;
  name: string;
  isMega: boolean;
  types: string[];
  abilityId: string | null;
  itemId: string | null;
  itemName: string | null;
  stats: StatBlock;
  hasScarf: boolean;
  effectiveSpe: number;
  damagingMoves: Array<{ move: MoveEntry; effectiveType: string }>;
  role: 'physical' | 'special' | 'mixed' | 'support';
}

export interface DefensiveTypeRow {
  attackType: string;
  multipliers: number[];
  weakCount: number;
  quadWeakCount: number;
  resistCount: number;
  immuneCount: number;
  status: 'critical' | 'warning' | 'solid' | 'neutral';
}

export interface OffensiveTypeRow {
  defendType: string;
  coveredBy: Array<{
    slotIndex: number;
    formId: string;
    pokemonName: string;
    moves: string[];
  }>;
  coverageCount: number;
}

export interface TeamAlert {
  id: string;
  level: 'error' | 'warning' | 'info' | 'ok';
  title: string;
  detail: string;
}

export interface UtilitySummary {
  protect: number;
  fakeOut: number;
  speedControl: number;
  redirection: number;
  fieldSetters: number;
}

export interface UncoveredThreat {
  key: string;
  formId: string;
  name: string;
  rank: number | null;
  isMega: boolean;
  types: string[];
}

export interface TeamAnalysisResult {
  members: TeamMemberSummary[];
  defensiveRows: DefensiveTypeRow[];
  offensiveRows: OffensiveTypeRow[];
  alerts: TeamAlert[];
  hasError: boolean;
  hasCriticalWeakness: boolean;
  roleCounts: {
    physical: number;
    special: number;
    mixed: number;
    support: number;
  };
  utility: UtilitySummary;
  speedOrder: TeamMemberSummary[];
  metaUncovered: UncoveredThreat[];
}

const PROTECT_MOVES = new Set([
  'protect',
  'detect',
  'spikyshield',
  'kingsshield',
  'banefulbunker',
  'silktrap',
  'burningbulwark',
]);

const SPEED_CONTROL_MOVES = new Set([
  'tailwind',
  'trickroom',
  'icywind',
  'electroweb',
  'thunderwave',
  'bulldoze',
  'glare',
]);

const REDIRECTION_MOVES = new Set(['followme', 'ragepowder']);

const FIELD_ABILITIES = new Set([
  'drought',
  'orichalcumpulse',
  'drizzle',
  'snowwarning',
  'sandstream',
  'grassysurge',
  'electricsurge',
  'hadronengine',
  'psychicsurge',
  'mistysurge',
]);

const FIELD_MOVES = new Set([
  'sunnyday',
  'raindance',
  'snowscape',
  'sandstorm',
  'grassyterrain',
  'electricterrain',
  'psychicterrain',
  'mistyterrain',
]);

function getEffectiveDefensiveMultiplier(
  attackType: string,
  memberTypes: string[],
  abilityId: string | null,
  reference: ChampionsReferenceData,
  itemId: string | null = null
): number {
  let mult = getTypeEffectiveness(
    attackType,
    memberTypes,
    abilityId,
    reference.typeChart,
    undefined,
    undefined,
    itemId
  );
  if (mult > 0 && abilityId === 'thickfat' && (attackType === 'Fire' || attackType === 'Ice')) {
    mult *= 0.5;
  }
  if (mult > 0 && abilityId === 'waterbubble' && attackType === 'Fire') {
    mult *= 0.5;
  }
  if (mult > 0 && abilityId === 'purifyingsalt' && attackType === 'Ghost') {
    mult *= 0.5;
  }
  if (mult > 0 && abilityId === 'dryskin' && attackType === 'Fire') {
    mult *= 1.25;
  }
  return mult;
}

export function analyzeTeam(
  team: Team,
  reference: ChampionsReferenceData,
  formatData: FormatData | null
): TeamAnalysisResult {
  const members: TeamMemberSummary[] = [];
  const roleCounts = { physical: 0, special: 0, mixed: 0, support: 0 };
  const utility: UtilitySummary = {
    protect: 0,
    fakeOut: 0,
    speedControl: 0,
    redirection: 0,
    fieldSetters: 0,
  };

  const itemUsageMap = new Map<string, string[]>();
  const incompleteMembers: string[] = [];
  let megaCount = 0;

  team.members.forEach((m, slotIndex) => {
    const { base, effective, isMegaActive } = getEffectiveForm(
      reference.pokedex,
      m.pokemonId,
      m.itemId
    );
    const dex = effective ?? base;
    if (!dex) return;

    const abilityId =
      isMegaActive && dex.abilities['0']
        ? toId(dex.abilities['0'])
        : m.abilityId ?? null;
    const item = m.itemId ? reference.items[m.itemId] : undefined;
    const nature = m.natureId ? reference.natures[m.natureId] : null;
    const stats = calculateLevel50Stats(dex.baseStats, m.sp, nature);
    const hasScarf = m.itemId === 'choicescarf';
    const effectiveSpe = applySpeedModifiers(stats.spe, {
      scarf: hasScarf,
      tailwind: false,
      ironBall: m.itemId === 'ironball',
    });

    if (isMegaActive) megaCount++;
    if (m.itemId) {
      const list = itemUsageMap.get(m.itemId) ?? [];
      list.push(dex.name);
      itemUsageMap.set(m.itemId, list);
    }

    const validMoves = m.moves.filter(Boolean);
    if (validMoves.length < 4 || totalSp(m.sp) < SP_TOTAL_MAX) {
      incompleteMembers.push(dex.name);
    }

    const damagingMoves: Array<{ move: MoveEntry; effectiveType: string }> = [];
    let physCount = 0;
    let specCount = 0;
    let hasProtect = false;
    let hasFakeOut = false;
    let hasSpeedCtrl = false;
    let hasRedirect = false;
    let hasField = Boolean(abilityId && FIELD_ABILITIES.has(abilityId));

    for (const mvId of validMoves) {
      const mv = reference.moves[mvId];
      if (!mv) continue;
      if (PROTECT_MOVES.has(mv.id)) hasProtect = true;
      if (mv.id === 'fakeout') hasFakeOut = true;
      if (SPEED_CONTROL_MOVES.has(mv.id)) hasSpeedCtrl = true;
      if (REDIRECTION_MOVES.has(mv.id)) hasRedirect = true;
      if (FIELD_MOVES.has(mv.id)) hasField = true;

      if (mv.category !== 'Status' && mv.basePower > 0) {
        const effType = resolveEffectiveMoveType(mv, abilityId).type;
        damagingMoves.push({ move: mv, effectiveType: effType });
        if (mv.category === 'Physical') physCount++;
        else if (mv.category === 'Special') specCount++;
      }
    }

    if (hasProtect) utility.protect++;
    if (hasFakeOut) utility.fakeOut++;
    if (hasSpeedCtrl) utility.speedControl++;
    if (hasRedirect) utility.redirection++;
    if (hasField) utility.fieldSetters++;

    let role: TeamMemberSummary['role'] = 'support';
    if (physCount >= 2 && specCount >= 2) role = 'mixed';
    else if (physCount >= 2) role = 'physical';
    else if (specCount >= 2) role = 'special';
    else if (physCount === 1 && specCount === 1) role = 'mixed';
    else if (physCount === 1) role = 'physical';
    else if (specCount === 1) role = 'special';

    roleCounts[role]++;

    members.push({
      slotIndex,
      pokemonId: m.pokemonId,
      formId: dex.id,
      name: dex.name,
      isMega: isMegaActive,
      types: dex.types,
      abilityId,
      itemId: m.itemId ?? null,
      itemName: item?.name ?? null,
      stats,
      hasScarf,
      effectiveSpe,
      damagingMoves,
      role,
    });
  });

  // Defensive matrix (18 types)
  const defensiveRows: DefensiveTypeRow[] = reference.typeChart.types.map((attackType) => {
    const multipliers = members.map((mem) =>
      getEffectiveDefensiveMultiplier(attackType, mem.types, mem.abilityId, reference, mem.itemId)
    );
    let weakCount = 0;
    let quadWeakCount = 0;
    let resistCount = 0;
    let immuneCount = 0;

    for (const mult of multipliers) {
      if (mult === 0) immuneCount++;
      else if (mult < 1) resistCount++;
      else if (mult >= 4) {
        weakCount++;
        quadWeakCount++;
      } else if (mult > 1) {
        weakCount++;
      }
    }

    const mitigations = resistCount + immuneCount;
    let status: DefensiveTypeRow['status'] = 'neutral';
    if (weakCount >= 3 || (weakCount >= 2 && mitigations === 0)) {
      status = 'critical';
    } else if (weakCount > mitigations) {
      status = 'warning';
    } else if (mitigations > weakCount) {
      status = 'solid';
    }

    return {
      attackType,
      multipliers,
      weakCount,
      quadWeakCount,
      resistCount,
      immuneCount,
      status,
    };
  });

  // Offensive coverage (18 types)
  const offensiveRows: OffensiveTypeRow[] = reference.typeChart.types.map((defendType) => {
    const coveredBy: OffensiveTypeRow['coveredBy'] = [];
    for (const mem of members) {
      const seMoves = mem.damagingMoves
        .filter(
          (dm) =>
            getTypeEffectiveness(
              dm.effectiveType,
              [defendType],
              null,
              reference.typeChart,
              undefined,
              dm.move.id
            ) > 1
        )
        .map((dm) => dm.move.name);
      if (seMoves.length > 0) {
        coveredBy.push({
          slotIndex: mem.slotIndex,
          formId: mem.formId,
          pokemonName: mem.name,
          moves: seMoves,
        });
      }
    }
    return {
      defendType,
      coveredBy,
      coverageCount: coveredBy.length,
    };
  });

  // Meta uncovered threats (Top 100)
  const metaUncovered: UncoveredThreat[] = [];
  if (formatData && members.length > 0) {
    const top100 = formatData.rankings.slice(0, 100);
    for (const r of top100) {
      if (metaUncovered.length >= 12) break;
      const usage = formatData.pokemon[r.id];
      const baseDex = reference.pokedex[r.id];
      if (!baseDex) continue;

      const forms: Array<{ dex: PokedexEntry; isMega: boolean; key: string }> = [];
      let totalMegaUsage = 0;
      for (const mega of baseDex.megaForms) {
        const megaDex = reference.pokedex[mega.formId];
        if (!megaDex) continue;
        const mu = usage?.items.find((i) => i.id === mega.itemId)?.usage ?? 0;
        totalMegaUsage += mu;
        if (mu >= 5) {
          forms.push({ dex: megaDex, isMega: true, key: `${mega.formId}:mega` });
        }
      }
      if (totalMegaUsage < 90) {
        forms.push({ dex: baseDex, isMega: false, key: `${r.id}:base` });
      }

      for (const f of forms) {
        if (metaUncovered.length >= 12) break;
        const abilityId = f.isMega && f.dex.abilities['0']
          ? toId(f.dex.abilities['0'])
          : usage?.abilities[0]?.id ?? null;

        const isCovered = members.some((mem) =>
          mem.damagingMoves.some(
            (dm) =>
              getTypeEffectiveness(
                dm.effectiveType,
                f.dex.types,
                abilityId,
                reference.typeChart,
                undefined,
                dm.move.id
              ) > 1
          )
        );
        if (!isCovered) {
          metaUncovered.push({
            key: f.key,
            formId: f.dex.id,
            name: f.dex.name,
            rank: r.rank,
            isMega: f.isMega,
            types: f.dex.types,
          });
        }
      }
    }
  }

  // Diagnostics & Alerts
  const alerts: TeamAlert[] = [];

  for (const [itemId, owners] of itemUsageMap.entries()) {
    if (owners.length > 1) {
      const itemName = reference.items[itemId]?.name ?? itemId;
      alerts.push({
        id: `item-clause-${itemId}`,
        level: 'error',
        title: `Cláusula de objeto violada: ${itemName}`,
        detail: `Equipado en ${owners.join(', ')}.`,
      });
    }
  }

  if (megaCount >= 2) {
    alerts.push({
      id: 'mega-multi',
      level: 'warning',
      title: `${megaCount} Megapiedras en el equipo`,
      detail: 'Solo podés megaevolucionar a 1 Pokémon por combate.',
    });
  } else if (megaCount === 1) {
    alerts.push({
      id: 'mega-ok',
      level: 'ok',
      title: '1 Megaevolución lista',
      detail: 'Buen balance para el límite de 1 Mega por combate.',
    });
  } else if (members.length > 0) {
    alerts.push({
      id: 'mega-none',
      level: 'info',
      title: 'Sin Megaevolución',
      detail: 'Tu equipo no lleva ninguna Megapiedra equipada.',
    });
  }

  const criticalRows = defensiveRows.filter((r) => r.status === 'critical');
  if (criticalRows.length > 0) {
    alerts.push({
      id: 'critical-weak',
      level: 'warning',
      title: `Debilidad crítica (${criticalRows.length})`,
      detail: `Varios Pokémon sufren contra: ${criticalRows.map((r) => r.attackType).join(', ')}.`,
    });
  }

  if (members.length >= 4 && roleCounts.mixed === 0) {
    if (roleCounts.physical === 0 && roleCounts.special > 0) {
      alerts.push({
        id: 'skew-special',
        level: 'warning',
        title: 'Equipo muy orientado a Especial',
        detail: 'No tenés atacantes físicos; Assault Vest y muros especiales pueden frenarte.',
      });
    } else if (roleCounts.special === 0 && roleCounts.physical > 0) {
      alerts.push({
        id: 'skew-physical',
        level: 'warning',
        title: 'Equipo muy orientado a Físico',
        detail: 'No tenés atacantes especiales; Intimidate y quemaduras pueden frenarte.',
      });
    }
  }

  if (incompleteMembers.length > 0) {
    alerts.push({
      id: 'incomplete-builds',
      level: 'info',
      title: 'Sets incompletos',
      detail: `Revisá SP o movimientos de: ${incompleteMembers.join(', ')}.`,
    });
  }

  const speedOrder = [...members].sort(
    (a, b) => b.effectiveSpe - a.effectiveSpe || a.name.localeCompare(b.name)
  );

  return {
    members,
    defensiveRows,
    offensiveRows,
    alerts,
    hasError: alerts.some((a) => a.level === 'error'),
    hasCriticalWeakness: criticalRows.length > 0,
    roleCounts,
    utility,
    speedOrder,
    metaUncovered,
  };
}
