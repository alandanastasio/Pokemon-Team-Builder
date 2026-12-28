import type {
  BattleFormat,
  ChampionsReferenceData,
  StatBlock,
  StatKey,
} from '../types/champions';
import type { Team, TeamMember } from '../types/team';
import { EMPTY_SP, SP_STAT_MAX, SP_TOTAL_MAX } from './pokemon';

const APP_ID = 'pokemon-champions-teambuilder';
const SCHEMA_VERSION = 1;
const MAX_TEAM_SIZE = 6;

const STAT_ORDER: StatKey[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];

const STAT_EXPORT_LABELS: Record<StatKey, string> = {
  hp: 'HP',
  atk: 'Atk',
  def: 'Def',
  spa: 'SpA',
  spd: 'SpD',
  spe: 'Spe',
};

const STAT_ALIAS_MAP: Record<string, StatKey> = {
  hp: 'hp',
  ps: 'hp',
  atk: 'atk',
  attack: 'atk',
  def: 'def',
  defense: 'def',
  spa: 'spa',
  spatk: 'spa',
  specialattack: 'spa',
  spd: 'spd',
  spdef: 'spd',
  specialdefense: 'spd',
  spe: 'spe',
  speed: 'spe',
  vel: 'spe',
};

export type TextExportMode = 'champions' | 'showdown';

export interface JsonTeamPayload {
  app: typeof APP_ID;
  version: number;
  type: 'team';
  exportedAt: string;
  team: Team;
}

export interface JsonBundlePayload {
  app: typeof APP_ID;
  version: number;
  type: 'bundle';
  exportedAt: string;
  teams: Team[];
}

export interface ImportParseResult {
  kind: 'text' | 'team-json' | 'bundle-json';
  members: TeamMember[];
  teams: Team[];
  suggestedName?: string;
  suggestedFormat?: BattleFormat;
  warnings: string[];
  error?: string;
}

function toId(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/**
 * Convierte SP de Pokémon Champions (0..32) a EV equivalente de Showdown/Gen 9 (0..252).
 * 0 -> 0, 1 -> 4, 2 -> 12, ..., 32 -> 252.
 */
export function spToEv(sp: number): number {
  const n = Math.floor(Number.isFinite(sp) ? sp : 0);
  if (n <= 0) return 0;
  return Math.min(252, n * 8 - 4);
}

/**
 * Convierte EV de Showdown/Gen 9 (0..252) a SP de Pokémon Champions (0..32).
 * Inversa exacta para todos los valores producidos por spToEv(0..32).
 */
export function evToSp(ev: number): number {
  const n = Math.floor(Number.isFinite(ev) ? ev : 0);
  if (n <= 0) return 0;
  return Math.min(SP_STAT_MAX, Math.floor((n + 4) / 8));
}

/**
 * Normaliza un bloque de SP para respetar el tope de 32 por stat y 66 en total.
 * Si el total excede 66, recorta progresivamente desde la stat más alta.
 */
export function normalizeSpBudget(sp: StatBlock): { sp: StatBlock; clamped: boolean } {
  const next: StatBlock = { ...EMPTY_SP };
  let clamped = false;

  for (const key of STAT_ORDER) {
    const raw = Number(sp[key] ?? 0);
    const val = Number.isFinite(raw) ? Math.floor(raw) : 0;
    const bounded = Math.max(0, Math.min(SP_STAT_MAX, val));
    if (bounded !== val) clamped = true;
    next[key] = bounded;
  }

  let total = STAT_ORDER.reduce((acc, k) => acc + next[k], 0);
  if (total > SP_TOTAL_MAX) {
    clamped = true;
    while (total > SP_TOTAL_MAX) {
      let maxKey: StatKey = 'hp';
      for (const k of STAT_ORDER) {
        if (next[k] > next[maxKey]) maxKey = k;
      }
      if (next[maxKey] <= 0) break;
      next[maxKey] -= 1;
      total -= 1;
    }
  }

  return { sp: next, clamped };
}

function buildNameLookups(reference: ChampionsReferenceData) {
  const pokemonByName = new Map<string, string>();
  for (const entry of Object.values(reference.pokedex)) {
    pokemonByName.set(entry.id, entry.id);
    pokemonByName.set(toId(entry.name), entry.id);
  }

  const itemByName = new Map<string, string>();
  for (const entry of Object.values(reference.items)) {
    itemByName.set(entry.id, entry.id);
    itemByName.set(toId(entry.name), entry.id);
  }

  const abilityByName = new Map<string, string>();
  for (const entry of Object.values(reference.abilities)) {
    abilityByName.set(entry.id, entry.id);
    abilityByName.set(toId(entry.name), entry.id);
  }

  const moveByName = new Map<string, string>();
  for (const entry of Object.values(reference.moves)) {
    moveByName.set(entry.id, entry.id);
    moveByName.set(toId(entry.name), entry.id);
  }

  const natureByName = new Map<string, string>();
  for (const entry of Object.values(reference.natures)) {
    natureByName.set(entry.id, entry.id);
    natureByName.set(toId(entry.name), entry.id);
  }

  return { pokemonByName, itemByName, abilityByName, moveByName, natureByName };
}

function formatSpreadLine(sp: StatBlock, mode: TextExportMode): string | null {
  const parts: string[] = [];
  for (const key of STAT_ORDER) {
    const raw = sp[key] ?? 0;
    const val = mode === 'champions' ? raw : spToEv(raw);
    if (val > 0) {
      parts.push(`${val} ${STAT_EXPORT_LABELS[key]}`);
    }
  }
  if (parts.length === 0) return null;
  const label = mode === 'champions' ? 'SPs' : 'EVs';
  return `${label}: ${parts.join(' / ')}`;
}

export function exportMemberToText(
  member: TeamMember,
  reference: ChampionsReferenceData,
  mode: TextExportMode
): string {
  const species = reference.pokedex[member.pokemonId];
  const speciesName = species?.name ?? member.pokemonId;
  const itemName = member.itemId ? reference.items[member.itemId]?.name : null;
  const abilityName = member.abilityId
    ? reference.abilities[member.abilityId]?.name
    : null;
  const natureName = member.natureId ? reference.natures[member.natureId]?.name : null;

  const lines: string[] = [];
  lines.push(itemName ? `${speciesName} @ ${itemName}` : speciesName);

  if (abilityName) {
    lines.push(`Ability: ${abilityName}`);
  }
  lines.push('Level: 50');

  const spreadLine = formatSpreadLine(member.sp, mode);
  if (spreadLine) {
    lines.push(spreadLine);
  }

  if (natureName) {
    lines.push(`${natureName} Nature`);
  }

  for (const moveId of member.moves) {
    if (!moveId) continue;
    const moveName = reference.moves[moveId]?.name;
    if (moveName) {
      lines.push(`- ${moveName}`);
    }
  }

  return lines.join('\n');
}

export function exportTeamToText(
  team: Team,
  reference: ChampionsReferenceData,
  mode: TextExportMode
): string {
  return team.members
    .map((member) => exportMemberToText(member, reference, mode))
    .join('\n\n');
}

export function exportTeamToJson(team: Team): string {
  const payload: JsonTeamPayload = {
    app: APP_ID,
    version: SCHEMA_VERSION,
    type: 'team',
    exportedAt: new Date().toISOString(),
    team,
  };
  return JSON.stringify(payload, null, 2);
}

export function exportAllTeamsToJson(teams: Team[]): string {
  const payload: JsonBundlePayload = {
    app: APP_ID,
    version: SCHEMA_VERSION,
    type: 'bundle',
    exportedAt: new Date().toISOString(),
    teams,
  };
  return JSON.stringify(payload, null, 2);
}

function sanitizeMember(
  raw: unknown,
  reference: ChampionsReferenceData,
  warnings: string[],
  contextLabel: string
): TeamMember | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawPokemonId = typeof obj.pokemonId === 'string' ? obj.pokemonId : '';
  let pokemonId = rawPokemonId;
  let itemId = typeof obj.itemId === 'string' && obj.itemId ? obj.itemId : null;

  const entry = reference.pokedex[pokemonId];
  if (!entry) {
    warnings.push(`${contextLabel}: Pokémon desconocido ("${rawPokemonId}").`);
    return null;
  }

  if (entry.isMega && entry.baseSpecies && reference.pokedex[entry.baseSpecies]) {
    if (!itemId && entry.requiredItem && reference.items[entry.requiredItem]) {
      itemId = entry.requiredItem;
    }
    warnings.push(
      `${contextLabel}: ${entry.name} se normalizó a ${reference.pokedex[entry.baseSpecies].name} con su megapiedra.`
    );
    pokemonId = entry.baseSpecies;
  }

  if (itemId && !reference.items[itemId]) {
    warnings.push(`${contextLabel} (${entry.name}): objeto "${itemId}" no encontrado.`);
    itemId = null;
  }

  let abilityId =
    typeof obj.abilityId === 'string' && obj.abilityId ? obj.abilityId : null;
  if (abilityId && !reference.abilities[abilityId]) {
    warnings.push(
      `${contextLabel} (${entry.name}): habilidad "${abilityId}" no encontrada.`
    );
    abilityId = null;
  }

  let natureId =
    typeof obj.natureId === 'string' && obj.natureId ? obj.natureId : null;
  if (natureId && !reference.natures[natureId]) {
    warnings.push(
      `${contextLabel} (${entry.name}): naturaleza "${natureId}" no encontrada.`
    );
    natureId = null;
  }

  const rawMoves = Array.isArray(obj.moves) ? obj.moves : [];
  const moves: string[] = [];
  for (const m of rawMoves) {
    if (moves.length >= 4) break;
    if (typeof m !== 'string' || !m) continue;
    if (reference.moves[m]) {
      if (!moves.includes(m)) moves.push(m);
    } else {
      warnings.push(`${contextLabel} (${entry.name}): movimiento "${m}" no encontrado.`);
    }
  }

  const rawSp =
    obj.sp && typeof obj.sp === 'object' ? (obj.sp as Partial<StatBlock>) : {};
  const { sp, clamped } = normalizeSpBudget({
    hp: Number(rawSp.hp ?? 0),
    atk: Number(rawSp.atk ?? 0),
    def: Number(rawSp.def ?? 0),
    spa: Number(rawSp.spa ?? 0),
    spd: Number(rawSp.spd ?? 0),
    spe: Number(rawSp.spe ?? 0),
  });
  if (clamped) {
    warnings.push(
      `${contextLabel} (${entry.name}): SP ajustados al límite (máx. 32/stat, 66 total).`
    );
  }

  return {
    pokemonId,
    itemId,
    abilityId,
    natureId,
    moves,
    sp,
  };
}

function sanitizeTeamObject(
  raw: unknown,
  reference: ChampionsReferenceData,
  warnings: string[],
  fallbackIndex: number
): Team | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.members)) return null;

  const rawName = typeof obj.name === 'string' ? obj.name.trim() : '';
  const name = rawName || `Equipo importado ${fallbackIndex + 1}`;
  const format: BattleFormat = obj.format === 'singles' ? 'singles' : 'doubles';

  const seen = new Set<string>();
  const members: TeamMember[] = [];
  for (const rawMember of obj.members) {
    if (members.length >= MAX_TEAM_SIZE) {
      warnings.push(`${name}: se limitó el equipo a ${MAX_TEAM_SIZE} Pokémon.`);
      break;
    }
    const sanitized = sanitizeMember(rawMember, reference, warnings, name);
    if (!sanitized) continue;
    if (seen.has(sanitized.pokemonId)) {
      const speciesName =
        reference.pokedex[sanitized.pokemonId]?.name ?? sanitized.pokemonId;
      warnings.push(`${name}: ${speciesName} repetido (omitido por Species Clause).`);
      continue;
    }
    seen.add(sanitized.pokemonId);
    members.push(sanitized);
  }

  const now = new Date().toISOString();
  return {
    id: typeof obj.id === 'string' && obj.id ? obj.id : `imported-${Date.now()}-${fallbackIndex}`,
    name,
    format,
    members,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : now,
    updatedAt: now,
  };
}

function parseJsonImport(
  trimmed: string,
  reference: ChampionsReferenceData
): ImportParseResult {
  const warnings: string[] = [];
  let parsed: unknown;

  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      kind: 'team-json',
      members: [],
      teams: [],
      warnings,
      error: 'El JSON no es válido. Verificá comas, llaves y comillas.',
    };
  }

  if (Array.isArray(parsed)) {
    const teams = parsed
      .map((item, idx) => sanitizeTeamObject(item, reference, warnings, idx))
      .filter((t): t is Team => t !== null);
    if (teams.length === 0) {
      return {
        kind: 'bundle-json',
        members: [],
        teams: [],
        warnings,
        error: 'El arreglo JSON no contiene equipos válidos.',
      };
    }
    return {
      kind: 'bundle-json',
      members: teams[0].members,
      teams,
      suggestedName: teams[0].name,
      suggestedFormat: teams[0].format,
      warnings,
    };
  }

  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;

    if (obj.type === 'bundle' && Array.isArray(obj.teams)) {
      const teams = obj.teams
        .map((item, idx) => sanitizeTeamObject(item, reference, warnings, idx))
        .filter((t): t is Team => t !== null);
      if (teams.length === 0) {
        return {
          kind: 'bundle-json',
          members: [],
          teams: [],
          warnings,
          error: 'El respaldo JSON no contiene equipos válidos.',
        };
      }
      return {
        kind: 'bundle-json',
        members: teams[0].members,
        teams,
        suggestedName: teams[0].name,
        suggestedFormat: teams[0].format,
        warnings,
      };
    }

    if (obj.type === 'team' && obj.team) {
      const team = sanitizeTeamObject(obj.team, reference, warnings, 0);
      if (!team) {
        return {
          kind: 'team-json',
          members: [],
          teams: [],
          warnings,
          error: 'El JSON no contiene un equipo válido.',
        };
      }
      return {
        kind: 'team-json',
        members: team.members,
        teams: [team],
        suggestedName: team.name,
        suggestedFormat: team.format,
        warnings,
      };
    }

    if (Array.isArray(obj.members)) {
      const team = sanitizeTeamObject(obj, reference, warnings, 0);
      if (!team) {
        return {
          kind: 'team-json',
          members: [],
          teams: [],
          warnings,
          error: 'El objeto JSON no contiene un equipo válido.',
        };
      }
      return {
        kind: 'team-json',
        members: team.members,
        teams: [team],
        suggestedName: team.name,
        suggestedFormat: team.format,
        warnings,
      };
    }
  }

  return {
    kind: 'team-json',
    members: [],
    teams: [],
    warnings,
    error: 'Formato JSON no reconocido. Usá un archivo exportado por esta aplicación.',
  };
}

function parseSpeciesAndItemHeader(headerLine: string): {
  speciesName: string;
  itemName: string | null;
} {
  let left = headerLine.trim();
  let itemName: string | null = null;

  const atIndex = left.lastIndexOf(' @ ');
  if (atIndex !== -1) {
    itemName = left.slice(atIndex + 3).trim() || null;
    left = left.slice(0, atIndex).trim();
  }

  // Quitar sufijo de género "(M)" o "(F)"
  left = left.replace(/\s*\([MFmf]\)\s*$/, '').trim();

  // Si hay apodo: "Apodo (Especie)" -> tomar "Especie"
  const nickMatch = left.match(/\(([^()]+)\)\s*$/);
  if (nickMatch) {
    left = nickMatch[1].trim();
  }

  return { speciesName: left, itemName };
}

function parseSpreadValues(
  rawValues: string,
  unit: 'sp' | 'ev',
  speciesName: string,
  warnings: string[]
): StatBlock {
  const parsed: StatBlock = { ...EMPTY_SP };
  const segments = rawValues.split('/');

  for (const segment of segments) {
    const match = segment.trim().match(/^(\d+)\s+([A-Za-z. ]+)$/);
    if (!match) continue;
    const num = Number(match[1]);
    const statKey = STAT_ALIAS_MAP[toId(match[2])];
    if (!statKey) continue;
    parsed[statKey] = unit === 'ev' ? evToSp(num) : num;
  }

  const { sp, clamped } = normalizeSpBudget(parsed);
  if (clamped) {
    warnings.push(
      `${speciesName}: distribución ajustada al límite de Champions (máx. 32/stat, 66 total).`
    );
  }
  return sp;
}

export function parseImportInput(
  raw: string,
  reference: ChampionsReferenceData
): ImportParseResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      kind: 'text',
      members: [],
      teams: [],
      warnings: [],
      error: 'Pegá un equipo en texto o JSON para importar.',
    };
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return parseJsonImport(trimmed, reference);
  }

  const lookups = buildNameLookups(reference);
  const warnings: string[] = [];
  const members: TeamMember[] = [];
  const seenSpecies = new Set<string>();

  const blocks = trimmed
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n+/)
    .map((block) => block.split('\n').map((l) => l.trim()).filter(Boolean))
    .filter((lines) => lines.length > 0);

  for (const lines of blocks) {
    const { speciesName, itemName } = parseSpeciesAndItemHeader(lines[0]);
    if (!speciesName) continue;

    let pokemonId = lookups.pokemonByName.get(toId(speciesName));
    if (!pokemonId) {
      warnings.push(`No se encontró el Pokémon "${speciesName}".`);
      continue;
    }

    if (members.length >= MAX_TEAM_SIZE) {
      warnings.push(
        `Se omitió a ${speciesName} porque el equipo ya tiene ${MAX_TEAM_SIZE} Pokémon.`
      );
      break;
    }

    let itemId: string | null = null;
    if (itemName) {
      itemId = lookups.itemByName.get(toId(itemName)) ?? null;
      if (!itemId) {
        warnings.push(`${speciesName}: no se encontró el objeto "${itemName}".`);
      }
    }

    const entry = reference.pokedex[pokemonId];
    if (entry?.isMega && entry.baseSpecies && reference.pokedex[entry.baseSpecies]) {
      if (!itemId && entry.requiredItem && reference.items[entry.requiredItem]) {
        itemId = entry.requiredItem;
      }
      warnings.push(
        `${entry.name} se importó como ${reference.pokedex[entry.baseSpecies].name} con su megapiedra.`
      );
      pokemonId = entry.baseSpecies;
    }

    if (seenSpecies.has(pokemonId)) {
      const displayName = reference.pokedex[pokemonId]?.name ?? speciesName;
      warnings.push(
        `${displayName} está repetido en el texto y fue omitido (Species Clause).`
      );
      continue;
    }

    let abilityId: string | null = null;
    let natureId: string | null = null;
    let sp: StatBlock = { ...EMPTY_SP };
    const moves: string[] = [];
    let hasExplicitSp = false;

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];

      if (/^ability\s*:/i.test(line)) {
        const val = line.replace(/^ability\s*:/i, '').trim();
        const found = lookups.abilityByName.get(toId(val));
        if (found) {
          abilityId = found;
        } else if (val) {
          warnings.push(`${speciesName}: no se encontró la habilidad "${val}".`);
        }
        continue;
      }

      if (/^sps?\s*:/i.test(line)) {
        const val = line.replace(/^sps?\s*:/i, '').trim();
        sp = parseSpreadValues(val, 'sp', speciesName, warnings);
        hasExplicitSp = true;
        continue;
      }

      if (/^evs?\s*:/i.test(line)) {
        if (!hasExplicitSp) {
          const val = line.replace(/^evs?\s*:/i, '').trim();
          sp = parseSpreadValues(val, 'ev', speciesName, warnings);
        }
        continue;
      }

      if (/\bnature$/i.test(line)) {
        const val = line.replace(/\bnature$/i, '').trim();
        const found = lookups.natureByName.get(toId(val));
        if (found) {
          natureId = found;
        } else if (val) {
          warnings.push(`${speciesName}: no se encontró la naturaleza "${val}".`);
        }
        continue;
      }

      if (line.startsWith('-') || line.startsWith('~')) {
        if (moves.length >= 4) continue;
        const val = line.slice(1).trim();
        const found = lookups.moveByName.get(toId(val));
        if (found) {
          if (!moves.includes(found)) moves.push(found);
        } else if (val) {
          warnings.push(`${speciesName}: no se encontró el movimiento "${val}".`);
        }
        continue;
      }

      // Ignorar líneas de Showdown que no aplican en Champions
      if (/^(level|shiny|tera\s*type|ivs|happiness|friendship|ball|gigantamax)\s*:/i.test(line)) {
        continue;
      }
    }

    seenSpecies.add(pokemonId);
    members.push({
      pokemonId,
      itemId,
      abilityId,
      natureId,
      moves,
      sp,
    });
  }

  if (members.length === 0) {
    return {
      kind: 'text',
      members: [],
      teams: [],
      warnings,
      error: 'No se pudo reconocer ningún Pokémon válido en el texto pegado.',
    };
  }

  return {
    kind: 'text',
    members,
    teams: [],
    warnings,
  };
}
