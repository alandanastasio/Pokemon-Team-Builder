#!/usr/bin/env python3
"""Download and normalize Pokémon Champions competitive & reference data.

Sources (all public GitHub raw endpoints, zero third-party Python dependencies):
  - Battle usage data (moves, abilities, items, natures, SP spreads, teammates,
    rankings, trends): MunchStats `mobile-packs` (fast, default) or
    `champions-data` (latest raw capture via `--live`).
  - Reference data (Pokédex incl. Mega Evolutions, Champions moves/abilities,
    items, learnsets): MunchStats `main/stats/`.
  - Natures & type effectiveness chart: `otterlyclueless/pokemon-champions-data`.

Output layout (normalized JSON designed for direct consumption by a Team Builder UI):
  data/
    metadata.json
    formats/
      doubles.json
      singles.json
    reference/
      pokedex.json
      moves.json
      abilities.json
      items.json
      natures.json
      learnsets.json
      type_chart.json
    assets/
      sheets/
        pokemonicons-sheet.png   # 40x30 px tiles, 12 columns
        itemicons-sheet.png      # 24x24 px tiles, 16 columns
      pokemon/
        <id>.webp                # 256x256 2D HOME renders (all base + Mega forms)
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import gzip
import io
import json
from pathlib import Path
import re
import sys
import time
import urllib.error
import urllib.request
from typing import Any

try:
    from PIL import Image
except ImportError:
    Image = None  # type: ignore[assignment]

USER_AGENT = "PokemonChampions-TeamBuilder-Fetcher/1.0"

MUNCH_RAW = "https://raw.githubusercontent.com/PizzaTimeJoshua/munchstats"
OTTER_RAW = "https://raw.githubusercontent.com/otterlyclueless/pokemon-champions-data/main"

URLS = {
    "manifest": f"{MUNCH_RAW}/mobile-packs/stats/champions/_manifest.json",
    "pack_doubles": f"{MUNCH_RAW}/mobile-packs/stats/champions/championsdoubles.json.gz",
    "pack_singles": f"{MUNCH_RAW}/mobile-packs/stats/champions/championssingles.json.gz",
    "live_index": f"{MUNCH_RAW}/champions-data/champions/index.json",
    "live_battle_tpl": f"{MUNCH_RAW}/champions-data/champions/battle/{{format_dir}}/{{slug}}.json",
    "pokedex": f"{MUNCH_RAW}/main/stats/pokedex.json",
    "moves": f"{MUNCH_RAW}/main/stats/champions_moves.json",
    "abilities": f"{MUNCH_RAW}/main/stats/champions_abilities.json",
    "items": f"{MUNCH_RAW}/main/stats/items.json",
    "static_index": f"{MUNCH_RAW}/main/stats/champions_index_static.json",
    "learnsets_gen9": f"{MUNCH_RAW}/main/stats/learnsets_gen9.json",
    "forms_index": f"{MUNCH_RAW}/main/stats/forms_index.json",
    "pokemon_sheet": f"{MUNCH_RAW}/main/static/pokemonicons-sheet.png",
    "item_sheet": f"{MUNCH_RAW}/main/static/itemicons-sheet.png",
    "pokeapi_list": "https://pokeapi.co/api/v2/pokemon?limit=3000",
    "pokeapi_home_tpl": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/{pid}.png",
    "pokeapi_art_tpl": "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/{pid}.png",
    "natures": f"{OTTER_RAW}/natures/natures.json",
    "type_chart": f"{OTTER_RAW}/type-chart/effectiveness.json",
}

TYPE_ICON_URLS = {
    "Bug": "https://archives.bulbagarden.net/media/upload/5/51/Bug_icon_HOME3.png",
    "Dark": "https://archives.bulbagarden.net/media/upload/7/71/Dark_icon_HOME3.png",
    "Dragon": "https://archives.bulbagarden.net/media/upload/c/c6/Dragon_icon_HOME3.png",
    "Electric": "https://archives.bulbagarden.net/media/upload/c/cf/Electric_icon_HOME3.png",
    "Fairy": "https://archives.bulbagarden.net/media/upload/0/0b/Fairy_icon_HOME3.png",
    "Fighting": "https://archives.bulbagarden.net/media/upload/c/c2/Fighting_icon_HOME3.png",
    "Fire": "https://archives.bulbagarden.net/media/upload/f/f9/Fire_icon_HOME3.png",
    "Flying": "https://archives.bulbagarden.net/media/upload/c/c5/Flying_icon_HOME3.png",
    "Ghost": "https://archives.bulbagarden.net/media/upload/2/23/Ghost_icon_HOME3.png",
    "Grass": "https://archives.bulbagarden.net/media/upload/8/81/Grass_icon_HOME3.png",
    "Ground": "https://archives.bulbagarden.net/media/upload/e/ee/Ground_icon_HOME3.png",
    "Ice": "https://archives.bulbagarden.net/media/upload/8/86/Ice_icon_HOME3.png",
    "Normal": "https://archives.bulbagarden.net/media/upload/8/8c/Normal_icon_HOME3.png",
    "Poison": "https://archives.bulbagarden.net/media/upload/9/98/Poison_icon_HOME3.png",
    "Psychic": "https://archives.bulbagarden.net/media/upload/2/2d/Psychic_icon_HOME3.png",
    "Rock": "https://archives.bulbagarden.net/media/upload/5/51/Rock_icon_HOME3.png",
    "Steel": "https://archives.bulbagarden.net/media/upload/7/78/Steel_icon_HOME3.png",
    "Water": "https://archives.bulbagarden.net/media/upload/e/e7/Water_icon_HOME3.png",
}

POKEAPI_NAME_OVERRIDES = {
    "aegislash": "aegislash-shield",
    "basculegion": "basculegion-male",
    "basculegionf": "basculegion-female",
    "gourgeist": "gourgeist-average",
    "greninjabond": "greninja-battle-bond",
    "indeedee": "indeedee-male",
    "indeedeef": "indeedee-female",
    "lycanroc": "lycanroc-midday",
    "maushold": "maushold-family-of-four",
    "meowstic": "meowstic-male",
    "meowsticf": "meowstic-female",
    "meowsticfmega": "meowstic-female-mega",
    "meowsticmmega": "meowstic-male-mega",
    "mimikyu": "mimikyu-disguised",
    "morpeko": "morpeko-full-belly",
    "palafin": "palafin-zero",
    "pyroar": "pyroar-male",
    "squawkabilly": "squawkabilly-green-plumage",
    "squawkabillyyellow": "squawkabilly-yellow-plumage",
    "tatsugiri": "tatsugiri-curly",
    "taurospaldeaaqua": "tauros-paldea-aqua-breed",
    "taurospaldeablaze": "tauros-paldea-blaze-breed",
    "taurospaldeacombat": "tauros-paldea-combat-breed",
    "toxtricity": "toxtricity-amped",
    "vivillonfancy": "vivillon",
}

STAT_KEY_MAP = {
    "hp": "hp",
    "attack": "atk",
    "atk": "atk",
    "defense": "def",
    "def": "def",
    "sp_attack": "spa",
    "sp. atk": "spa",
    "spa": "spa",
    "sp_defense": "spd",
    "sp. def": "spd",
    "spd": "spd",
    "speed": "spe",
    "spe": "spe",
}

STANDARD_TYPES = [
    "Bug", "Dark", "Dragon", "Electric", "Fairy", "Fighting",
    "Fire", "Flying", "Ghost", "Grass", "Ground", "Ice",
    "Normal", "Poison", "Psychic", "Rock", "Steel", "Water",
]

VALID_NATURES = {
    "hardy": "Hardy", "lonely": "Lonely", "brave": "Brave", "adamant": "Adamant", "naughty": "Naughty",
    "bold": "Bold", "docile": "Docile", "relaxed": "Relaxed", "impish": "Impish", "lax": "Lax",
    "timid": "Timid", "hasty": "Hasty", "serious": "Serious", "jolly": "Jolly", "naive": "Naive",
    "modest": "Modest", "mild": "Mild", "quiet": "Quiet", "bashful": "Bashful", "rash": "Rash",
    "calm": "Calm", "gentle": "Gentle", "sassy": "Sassy", "careful": "Careful", "quirky": "Quirky",
}


def normalize_nature(raw_name: str) -> tuple[str, str] | None:
    """Clean minor OCR noise in nature names (e.g. 'Lax ris' -> ('lax', 'Lax'))."""
    nat_id = to_id(raw_name)
    if nat_id in VALID_NATURES:
        return nat_id, VALID_NATURES[nat_id]
    first_token = to_id(raw_name.split()[0]) if raw_name.strip() else ""
    if first_token in VALID_NATURES:
        return first_token, VALID_NATURES[first_token]
    return None


def normalize_trend(raw_trend: Any) -> dict[str, list[Any]]:
    """Normalize both mobile-pack dict trends and live list-of-pairs trends."""
    if isinstance(raw_trend, dict):
        dates = list(raw_trend.get("months") or raw_trend.get("dates") or [])
        ranks = list(
            raw_trend.get("ranks")
            or raw_trend.get("usage")
            or raw_trend.get("values")
            or []
        )
        return {"dates": dates, "ranks": ranks}
    if isinstance(raw_trend, list):
        dates = [pair[0] for pair in raw_trend if isinstance(pair, list) and len(pair) >= 2]
        ranks = [pair[1] for pair in raw_trend if isinstance(pair, list) and len(pair) >= 2]
        return {"dates": dates, "ranks": ranks}
    return {"dates": [], "ranks": []}


def add_nature_usage(natures_list: list[dict[str, Any]], raw_name: str, usage: float) -> None:
    parsed = normalize_nature(raw_name)
    if parsed is None:
        return
    nat_id, nat_name = parsed
    for existing in natures_list:
        if existing["id"] == nat_id:
            existing["usage"] = round(existing["usage"] + usage, 2)
            return
    natures_list.append({"id": nat_id, "name": nat_name, "usage": usage})


def to_id(text: str) -> str:
    """Convert any Pokémon/move/ability/item name to a Showdown-style ID."""
    return re.sub(r"[^a-z0-9]", "", text.lower())


def parse_float(value: Any, default: float = 0.0) -> float:
    if value is None or value == "":
        return default
    if isinstance(value, (int, float)):
        return round(float(value), 2)
    cleaned = str(value).strip().rstrip("%")
    try:
        return round(float(cleaned), 2)
    except ValueError:
        return default


def parse_rank(value: Any) -> int | None:
    if value is None or value == "":
        return None
    cleaned = str(value).strip().lstrip("#")
    try:
        return int(cleaned)
    except ValueError:
        return None


def parse_spread_str(spread_str: str) -> dict[str, int] | None:
    parts = [p.strip() for p in spread_str.split("/")]
    if len(parts) != 6:
        return None
    try:
        vals = [int(p) for p in parts]
    except ValueError:
        return None
    return {
        "hp": vals[0],
        "atk": vals[1],
        "def": vals[2],
        "spa": vals[3],
        "spd": vals[4],
        "spe": vals[5],
    }


def fetch_bytes(url: str, *, timeout: int = 30, retries: int = 3) -> bytes:
    last_err: Exception | None = None
    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read()
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last_err = exc
            if attempt < retries:
                time.sleep(0.8 * attempt)
    raise RuntimeError(f"Failed to fetch {url}: {last_err}") from last_err


def fetch_json(url: str, *, gzipped: bool = False, timeout: int = 30, retries: int = 3) -> Any:
    last_err: Exception | None = None
    for attempt in range(1, retries + 1):
        try:
            raw = fetch_bytes(url, timeout=timeout, retries=1)
            if gzipped:
                raw = gzip.decompress(raw)
            return json.loads(raw.decode("utf-8"))
        except (RuntimeError, OSError, json.JSONDecodeError) as exc:
            last_err = exc
            if attempt < retries:
                time.sleep(0.8 * attempt)
    raise RuntimeError(f"Failed to fetch {url}: {last_err}") from last_err


def resolve_pokeapi_id(
    mon_id: str,
    mon_name: str,
    dex_num: int,
    pk_by_name: dict[str, int],
    pk_by_id: dict[str, int],
) -> tuple[int, bool]:
    override = POKEAPI_NAME_OVERRIDES.get(mon_id)
    if override and override in pk_by_name:
        return pk_by_name[override], False
    if mon_id in pk_by_id:
        return pk_by_id[mon_id], False
    hyphen_name = mon_name.lower().replace(" ", "-")
    if hyphen_name in pk_by_name:
        return pk_by_name[hyphen_name], False

    # Automatic gender / Mega suffix variants for future regulation forms
    for old_suffix, new_suffix in (
        ("-f-mega", "-female-mega"),
        ("-m-mega", "-male-mega"),
        ("-f", "-female"),
        ("-m", "-male"),
    ):
        if hyphen_name.endswith(old_suffix):
            candidate = hyphen_name[: -len(old_suffix)] + new_suffix
            if candidate in pk_by_name:
                return pk_by_name[candidate], False

    return dex_num, True


def load_existing_json(path: Path) -> Any:
    if not path.exists():
        return {}
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


def write_json(path: Path, payload: Any, *, compact: bool = False) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    if compact:
        text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    else:
        text = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    path.write_text(text, encoding="utf-8")
    return path.stat().st_size


def normalize_base_stats(stats: Any) -> dict[str, int]:
    if isinstance(stats, list) and len(stats) == 6:
        return {
            "hp": int(stats[0]),
            "atk": int(stats[1]),
            "def": int(stats[2]),
            "spa": int(stats[3]),
            "spd": int(stats[4]),
            "spe": int(stats[5]),
        }
    if isinstance(stats, dict):
        return {
            "hp": int(stats.get("hp", 0)),
            "atk": int(stats.get("atk", stats.get("attack", 0))),
            "def": int(stats.get("def", stats.get("defense", 0))),
            "spa": int(stats.get("spa", stats.get("sp_attack", 0))),
            "spd": int(stats.get("spd", stats.get("sp_defense", 0))),
            "spe": int(stats.get("spe", stats.get("speed", 0))),
        }
    return {"hp": 0, "atk": 0, "def": 0, "spa": 0, "spd": 0, "spe": 0}


def resolve_teammate_id(
    raw_name: str,
    index_by_name: dict[str, dict[str, Any]],
    active_ids: set[str],
    pokedex_raw: dict[str, Any],
) -> str:
    tm_info = index_by_name.get(raw_name, {})
    candidate = tm_info.get("showdownId") or to_id(raw_name)
    if candidate in active_ids:
        return candidate
    dex_entry = pokedex_raw.get(candidate)
    if dex_entry and dex_entry.get("baseSpecies"):
        base_id = to_id(dex_entry["baseSpecies"])
        if base_id in active_ids:
            return base_id
    return candidate


def build_format_from_pack(
    fmt_key: str,
    pack: dict[str, Any],
    index_by_name: dict[str, dict[str, Any]],
    pokedex_raw: dict[str, Any],
) -> dict[str, Any]:
    """Normalize a MunchStats mobile-pack payload into the UI schema."""
    pokemon_map: dict[str, dict[str, Any]] = {}
    rankings: list[dict[str, Any]] = []
    active_ids = {
        (index_by_name.get(name, {}).get("showdownId") or to_id(name))
        for name in pack.get("pokemon", {})
    }

    for name, raw in pack.get("pokemon", {}).items():
        idx_entry = index_by_name.get(name, {})
        mon_id = idx_entry.get("showdownId") or to_id(name)
        slug = idx_entry.get("slug") or to_id(name)
        rank = parse_rank(raw.get("rank"))
        types = list(raw.get("pokemon_types") or [])
        base_stats = normalize_base_stats(raw.get("base_stats"))

        moves = [
            {
                "id": to_id(item[0]),
                "name": item[0],
                "usage": parse_float(item[1]),
            }
            for item in (raw.get("moves_list") or [])
            if item and item[0]
        ]

        abilities = [
            {
                "id": to_id(item[0]),
                "name": item[0],
                "usage": parse_float(item[1]),
            }
            for item in (raw.get("abilities_list") or [])
            if item and item[0]
        ]

        items = [
            {
                "id": to_id(item[0]),
                "name": item[0],
                "usage": parse_float(item[1]),
            }
            for item in (raw.get("items_list") or [])
            if item and item[0]
        ]

        natures: list[dict[str, Any]] = []
        for item in raw.get("natures_list") or []:
            if item and item[0]:
                add_nature_usage(natures, item[0], parse_float(item[1]))

        spreads = []
        for item in raw.get("spreads_list") or []:
            if not item or not item[0]:
                continue
            sp_dict = parse_spread_str(item[0])
            if sp_dict is None:
                continue
            spreads.append(
                {
                    "raw": item[0],
                    "sp": sp_dict,
                    "totalSp": sum(sp_dict.values()),
                    "usage": parse_float(item[1]),
                }
            )

        teammates = []
        for item in raw.get("teammates_list") or []:
            if not item or not item[0]:
                continue
            tm_id = resolve_teammate_id(item[0], index_by_name, active_ids, pokedex_raw)
            teammates.append(
                {
                    "id": tm_id,
                    "name": item[0],
                    "rank": parse_rank(item[1]),
                }
            )

        trend = normalize_trend(raw.get("trend"))

        pokemon_map[mon_id] = {
            "id": mon_id,
            "name": name,
            "slug": slug,
            "rank": rank,
            "types": types,
            "baseStats": base_stats,
            "moves": moves,
            "abilities": abilities,
            "items": items,
            "natures": natures,
            "spreads": spreads,
            "teammates": teammates,
            "trend": trend,
        }

        rankings.append(
            {
                "rank": rank,
                "id": mon_id,
                "name": name,
                "types": types,
            }
        )

    rankings.sort(key=lambda r: (r["rank"] is None, r["rank"] or 999999, r["name"]))

    return {
        "format": fmt_key,
        "formatName": pack.get("format_name", f"[Champions] In-Game {fmt_key.title()}"),
        "updated": pack.get("updated", ""),
        "speciesCount": len(pokemon_map),
        "rankings": rankings,
        "pokemon": pokemon_map,
    }


def build_format_from_live(
    fmt_key: str,
    live_index: dict[str, Any],
    pokedex_raw: dict[str, Any],
    workers: int = 16,
) -> dict[str, Any]:
    """Fetch each Pokémon directly from the `champions-data` branch."""
    format_dir = "Doubles" if fmt_key == "doubles" else "Singles"
    entries = live_index.get("pokemon") or []
    index_by_name = {e["name"]: e for e in entries}
    active_ids = {e.get("showdownId") or to_id(e["name"]) for e in entries}

    def fetch_one(entry: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any] | None]:
        url = URLS["live_battle_tpl"].format(format_dir=format_dir, slug=entry["slug"])
        try:
            data = fetch_json(url, timeout=20, retries=2)
            return entry, data
        except RuntimeError:
            return entry, None

    pokemon_map: dict[str, dict[str, Any]] = {}
    rankings: list[dict[str, Any]] = []

    print(f"  Descargando {len(entries)} Pokémon en vivo ({format_dir}) con {workers} hilos...")
    completed = 0
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [pool.submit(fetch_one, e) for e in entries]
        for fut in as_completed(futures):
            entry, data = fut.result()
            completed += 1
            if completed % 50 == 0 or completed == len(entries):
                print(f"    [{format_dir}] {completed}/{len(entries)}")

            mon_id = entry.get("showdownId") or to_id(entry["name"])
            dex_info = pokedex_raw.get(mon_id, {})
            summary = (
                entry.get("summary", {})
                .get("battleSummary", {})
                .get(live_index.get("defaultSeason", "Current"), {})
                .get(format_dir, {})
            )
            rank = parse_rank(summary.get("position"))

            moves, abilities, items, natures, spreads, teammates = [], [], [], [], [], []
            if data:
                for row in data.get("rows") or []:
                    cat = row.get("category")
                    pct = parse_float(row.get("percentage_value", row.get("percentage")))
                    row_name = row.get("name", "")
                    if cat == "move" and row_name:
                        moves.append({"id": to_id(row_name), "name": row_name, "usage": pct})
                    elif cat == "ability" and row_name:
                        abilities.append({"id": to_id(row_name), "name": row_name, "usage": pct})
                    elif cat == "held_item" and row_name:
                        items.append({"id": to_id(row_name), "name": row_name, "usage": pct})
                    elif cat == "stat_alignment" and row_name:
                        add_nature_usage(natures, row_name, pct)
                    elif cat == "stat_points":
                        sp_dict = {
                            "hp": int(row.get("hp_points", 0)),
                            "atk": int(row.get("attack_points", 0)),
                            "def": int(row.get("defense_points", 0)),
                            "spa": int(row.get("sp_atk_points", 0)),
                            "spd": int(row.get("sp_def_points", 0)),
                            "spe": int(row.get("speed_points", 0)),
                        }
                        raw_str = "/".join(str(sp_dict[k]) for k in ("hp", "atk", "def", "spa", "spd", "spe"))
                        spreads.append(
                            {
                                "raw": raw_str,
                                "sp": sp_dict,
                                "totalSp": sum(sp_dict.values()),
                                "usage": pct,
                            }
                        )
                    elif cat == "teammate" and row_name:
                        tm_id = resolve_teammate_id(row_name, index_by_name, active_ids, pokedex_raw)
                        teammates.append(
                            {
                                "id": tm_id,
                                "name": row_name,
                                "rank": parse_rank(row.get("rank")),
                            }
                        )

            trend = normalize_trend((data or {}).get("trend"))

            types = list(dex_info.get("types") or [])
            base_stats = normalize_base_stats(dex_info.get("baseStats"))

            pokemon_map[mon_id] = {
                "id": mon_id,
                "name": entry["name"],
                "slug": entry["slug"],
                "rank": rank,
                "types": types,
                "baseStats": base_stats,
                "moves": moves,
                "abilities": abilities,
                "items": items,
                "natures": natures,
                "spreads": spreads,
                "teammates": teammates,
                "trend": trend,
            }
            rankings.append({"rank": rank, "id": mon_id, "name": entry["name"], "types": types})

    rankings.sort(key=lambda r: (r["rank"] is None, r["rank"] or 999999, r["name"]))

    return {
        "format": fmt_key,
        "formatName": f"[Champions] In-Game {format_dir}",
        "updated": live_index.get("publishedAt") or live_index.get("generatedAt") or "",
        "speciesCount": len(pokemon_map),
        "rankings": rankings,
        "pokemon": pokemon_map,
    }


def build_reference_data(
    active_ids: set[str],
    formats_data: dict[str, dict[str, Any]],
    pokedex_raw: dict[str, Any],
    moves_raw: dict[str, Any],
    abilities_raw: dict[str, Any],
    items_raw: dict[str, Any],
    static_index: dict[str, Any],
    learnsets_gen9: dict[str, Any],
    natures_raw: list[dict[str, Any]],
    type_chart_raw: dict[str, Any],
    forms_index: dict[str, int],
    pokeapi_list: dict[str, Any],
    sprite_ext: str = "webp",
    prev_pokedex: dict[str, Any] | None = None,
    prev_learnsets: dict[str, Any] | None = None,
    doubles_ids: set[str] | None = None,
    singles_ids: set[str] | None = None,
) -> dict[str, Any]:
    """Build compact, cross-linked reference dictionaries tailored for the UI."""
    prev_pokedex = prev_pokedex or {}
    prev_learnsets = prev_learnsets or {}

    pk_by_name: dict[str, int] = {}
    pk_by_id: dict[str, int] = {}
    for row in pokeapi_list.get("results") or []:
        name = row.get("name", "")
        url = row.get("url", "")
        if not name or not url:
            continue
        pid_str = url.rstrip("/").split("/")[-1]
        if pid_str.isdigit():
            pid = int(pid_str)
            pk_by_name[name] = pid
            pk_by_id[to_id(name)] = pid

    # 1. Identify Mega Stones & map base form -> mega forms
    mega_by_base: dict[str, list[dict[str, str]]] = {}
    mega_form_ids: set[str] = set()
    used_item_ids: set[str] = set()

    for fmt in formats_data.values():
        for mon in fmt["pokemon"].values():
            for it in mon["items"]:
                used_item_ids.add(it["id"])

    items_out: dict[str, dict[str, Any]] = {}
    for item_id, raw_item in items_raw.items():
        mega_stone = raw_item.get("megaStone")
        mega_evolutions: dict[str, str] = {}
        is_relevant_mega = False

        if isinstance(mega_stone, dict):
            for base_name, mega_name in mega_stone.items():
                base_id = to_id(base_name)
                mega_id = to_id(mega_name)
                mega_evolutions[base_id] = mega_id
                if base_id in active_ids and mega_id in pokedex_raw:
                    is_relevant_mega = True
                    mega_form_ids.add(mega_id)
                    mega_by_base.setdefault(base_id, []).append(
                        {
                            "itemId": item_id,
                            "itemName": raw_item.get("name", item_id),
                            "formId": mega_id,
                            "formName": pokedex_raw[mega_id].get("name", mega_name),
                        }
                    )

        # Keep items used in ranked play, relevant Mega Stones, or standard Gen 9 competitive items
        is_standard = raw_item.get("isNonstandard") is None
        if item_id in used_item_ids or is_relevant_mega or is_standard:
            spritenum = int(raw_item.get("spritenum", 0))
            icon_row, icon_col = divmod(spritenum, 16)
            entry: dict[str, Any] = {
                "id": item_id,
                "name": raw_item.get("name", item_id),
                "shortDesc": raw_item.get("shortDesc") or raw_item.get("desc") or "",
                "desc": raw_item.get("desc") or raw_item.get("shortDesc") or "",
                "isMegaStone": bool(mega_evolutions),
                "icon": {"row": icon_row, "col": icon_col},
            }
            if mega_evolutions:
                entry["megaEvolutions"] = mega_evolutions
            items_out[item_id] = entry

    # Ensure every item seen in battle data exists in items_out
    for fmt in formats_data.values():
        for mon in fmt["pokemon"].values():
            for it in mon["items"]:
                if it["id"] not in items_out:
                    items_out[it["id"]] = {
                        "id": it["id"],
                        "name": it["name"],
                        "shortDesc": "",
                        "desc": "",
                        "isMegaStone": False,
                        "icon": {"row": 0, "col": 0},
                    }

    # 2. Build Pokédex (all active Champions Pokémon + all their Mega forms)
    pokedex_out: dict[str, dict[str, Any]] = {}
    used_ability_ids: set[str] = set()
    pokeapi_fallbacks: list[str] = []

    for mon_id in sorted(active_ids | mega_form_ids):
        raw = pokedex_raw.get(mon_id)
        if not raw:
            continue
        mon_name = raw.get("name", mon_id)
        dex_num = int(raw.get("num", 0))
        base_stats = normalize_base_stats(raw.get("baseStats"))
        abilities = raw.get("abilities") or {}
        for ab_name in abilities.values():
            used_ability_ids.add(to_id(ab_name))

        is_mega = mon_id in mega_form_ids or "Mega" in str(raw.get("forme", ""))
        base_species = to_id(raw["baseSpecies"]) if raw.get("baseSpecies") else mon_id
        icon_idx = int(forms_index.get(mon_id, dex_num))
        icon_row, icon_col = divmod(icon_idx, 12)
        pokeapi_id, used_fallback = resolve_pokeapi_id(
            mon_id, mon_name, dex_num, pk_by_name, pk_by_id
        )
        if used_fallback:
            pokeapi_fallbacks.append(f"{mon_id} ({mon_name} -> #{pokeapi_id})")

        prev_entry = prev_pokedex.get(mon_id, {})
        legal_doubles = (
            (mon_id in doubles_ids or base_species in doubles_ids)
            if doubles_ids is not None
            else bool(prev_entry.get("legalInDoubles", False))
        )
        legal_singles = (
            (mon_id in singles_ids or base_species in singles_ids)
            if singles_ids is not None
            else bool(prev_entry.get("legalInSingles", False))
        )

        entry = {
            "id": mon_id,
            "name": mon_name,
            "dexNum": dex_num,
            "pokeapiId": pokeapi_id,
            "icon": {"row": icon_row, "col": icon_col},
            "sprite": f"assets/pokemon/{mon_id}.{sprite_ext}",
            "types": list(raw.get("types") or []),
            "baseStats": base_stats,
            "bst": sum(base_stats.values()),
            "abilities": abilities,
            "isMega": is_mega,
            "baseSpecies": base_species,
            "requiredItem": raw.get("requiredItem"),
            "megaForms": sorted(mega_by_base.get(mon_id, []), key=lambda m: m["formName"]),
            "legalInDoubles": legal_doubles,
            "legalInSingles": legal_singles,
        }
        pokedex_out[mon_id] = entry

    if pokeapi_fallbacks:
        print(
            "  Aviso: formas resueltas por fallback de dexNum en PokéAPI: "
            + ", ".join(pokeapi_fallbacks)
        )

    # Preserve previously known species so saved teams never break on rotation
    preserved_count = 0
    for mon_id, prev_entry in prev_pokedex.items():
        if mon_id in pokedex_out:
            continue
        preserved = dict(prev_entry)
        if doubles_ids is not None:
            preserved["legalInDoubles"] = False
        if singles_ids is not None:
            preserved["legalInSingles"] = False
        pokedex_out[mon_id] = preserved
        preserved_count += 1
    if preserved_count > 0:
        print(f"  Preservadas {preserved_count} especies previas (marcadas como no legales).")

    # 3. Build Learnsets (prefer Champions-mod learnsets, fallback to Gen 9 + observed ranked moves)
    static_pokemon = static_index.get("pokemon") or {}
    gen9_move_index = learnsets_gen9.get("moves") or []
    gen9_pokemon = learnsets_gen9.get("pokemon") or {}

    learnsets_out: dict[str, dict[str, Any]] = {}
    used_move_ids: set[str] = set()

    observed_moves_by_mon: dict[str, set[str]] = {}
    for fmt in formats_data.values():
        for mon_id, mon in fmt["pokemon"].items():
            for ab in mon["abilities"]:
                used_ability_ids.add(ab["id"])
            for mv in mon["moves"]:
                used_move_ids.add(mv["id"])
                observed_moves_by_mon.setdefault(mon_id, set()).add(mv["id"])

    for mon_id in sorted(active_ids):
        move_ids: set[str] = set()
        source_label = "champions"

        if mon_id in static_pokemon:
            for mv_name in static_pokemon[mon_id].get("learnableMoveNames") or []:
                move_ids.add(to_id(mv_name))
        else:
            source_label = "gen9+usage"
            lookup_keys = [mon_id]
            base_sp = pokedex_out.get(mon_id, {}).get("baseSpecies")
            if base_sp and base_sp != mon_id:
                lookup_keys.append(base_sp)
            for lk in lookup_keys:
                if lk in gen9_pokemon:
                    for item in gen9_pokemon[lk]:
                        idx = item[0] if isinstance(item, list) and item else None
                        if isinstance(idx, int) and 0 <= idx < len(gen9_move_index):
                            move_ids.add(gen9_move_index[idx])
                    break

        # Always guarantee observed ranked moves are present in the learnset
        move_ids |= observed_moves_by_mon.get(mon_id, set())
        used_move_ids |= move_ids

        learnsets_out[mon_id] = {
            "source": source_label,
            "moves": sorted(move_ids),
        }

    # Preserve learnsets of rotated-out species for saved teams
    for mon_id, prev_ls in prev_learnsets.items():
        if mon_id not in learnsets_out:
            learnsets_out[mon_id] = prev_ls
            for mv_id in prev_ls.get("moves") or []:
                used_move_ids.add(mv_id)

    # 4. Build Moves dictionary
    moves_out: dict[str, dict[str, Any]] = {}
    for move_id, raw_mv in moves_raw.items():
        if move_id in used_move_ids or raw_mv.get("isNonstandard") is None:
            moves_out[move_id] = {
                "id": move_id,
                "name": raw_mv.get("name", move_id),
                "type": raw_mv.get("type", "Normal"),
                "category": raw_mv.get("category", "Status"),
                "basePower": int(raw_mv.get("basePower", 0)),
                "accuracy": raw_mv.get("accuracy", True),
                "pp": int(raw_mv.get("pp", 0)),
                "priority": int(raw_mv.get("priority", 0)),
                "target": raw_mv.get("target", "normal"),
                "shortDesc": raw_mv.get("shortDesc") or raw_mv.get("desc") or "",
                "desc": raw_mv.get("desc") or raw_mv.get("shortDesc") or "",
            }

    # 5. Build Abilities dictionary
    abilities_out: dict[str, dict[str, Any]] = {}
    for ab_id, raw_ab in abilities_raw.items():
        if ab_id in used_ability_ids or raw_ab.get("isNonstandard") is None:
            abilities_out[ab_id] = {
                "id": ab_id,
                "name": raw_ab.get("name", ab_id),
                "shortDesc": raw_ab.get("shortDesc") or raw_ab.get("desc") or "",
                "desc": raw_ab.get("desc") or raw_ab.get("shortDesc") or "",
            }

    # 6. Build Natures dictionary
    natures_out: dict[str, dict[str, Any]] = {}
    for nat in natures_raw:
        nat_name = nat["name"]
        nat_id = to_id(nat_name)
        inc = STAT_KEY_MAP.get(str(nat.get("increasedStat") or "").lower())
        dec = STAT_KEY_MAP.get(str(nat.get("decreasedStat") or "").lower())
        natures_out[nat_id] = {
            "id": nat_id,
            "name": nat_name,
            "plus": inc,
            "minus": dec,
        }

    # 7. Build Type Chart (standard 18 types for Champions)
    raw_chart = type_chart_raw.get("chart") or {}
    clean_chart: dict[str, dict[str, float]] = {}
    for atk_type in STANDARD_TYPES:
        row = raw_chart.get(atk_type) or {}
        clean_chart[atk_type] = {
            def_type: float(row.get(def_type, 1.0))
            for def_type in STANDARD_TYPES
        }
    type_chart_out = {
        "types": STANDARD_TYPES,
        "chart": clean_chart,
    }

    return {
        "pokedex": pokedex_out,
        "moves": moves_out,
        "abilities": abilities_out,
        "items": items_out,
        "natures": natures_out,
        "learnsets": learnsets_out,
        "type_chart": type_chart_out,
    }


def download_assets(
    out_dir: Path,
    pokedex_out: dict[str, dict[str, Any]],
    *,
    sprite_format: str = "webp",
    sprite_size: int = 256,
    workers: int = 16,
    force: bool = False,
) -> dict[str, Any]:
    """Download spritesheets and 2D Pokémon HOME renders into out_dir/assets/."""
    sheets_dir = out_dir / "assets" / "sheets"
    pokemon_dir = out_dir / "assets" / "pokemon"
    sheets_dir.mkdir(parents=True, exist_ok=True)
    pokemon_dir.mkdir(parents=True, exist_ok=True)

    # 1. Spritesheets (always refreshed so new regulation icons are never stale)
    sheet_specs = [
        ("pokemonicons-sheet.png", URLS["pokemon_sheet"]),
        ("itemicons-sheet.png", URLS["item_sheet"]),
    ]
    sheet_bytes = 0
    for filename, url in sheet_specs:
        dest = sheets_dir / filename
        try:
            print(f"  Actualizando spritesheet: {filename}...")
            data = fetch_bytes(url, timeout=30, retries=3)
            dest.write_bytes(data)
        except RuntimeError as exc:
            if dest.exists() and dest.stat().st_size > 0:
                print(f"  Aviso: no se pudo actualizar {filename}, usando copia local ({exc})")
            else:
                raise
        sheet_bytes += dest.stat().st_size

    # 2. Individual 2D Pokémon renders
    mon_ids = sorted(pokedex_out.keys())
    downloaded = 0
    cached = 0
    fallback_art = 0
    missing: list[str] = []
    sprite_bytes = 0

    def fetch_and_save_sprite(mon_id: str) -> tuple[str, str, int]:
        entry = pokedex_out[mon_id]
        pid = entry["pokeapiId"]
        dest = pokemon_dir / f"{mon_id}.{sprite_format}"

        if not force and dest.exists() and dest.stat().st_size > 0:
            return mon_id, "cached", dest.stat().st_size

        raw: bytes | None = None
        used_fallback = False
        try:
            raw = fetch_bytes(URLS["pokeapi_home_tpl"].format(pid=pid), timeout=25, retries=2)
        except RuntimeError:
            try:
                raw = fetch_bytes(URLS["pokeapi_art_tpl"].format(pid=pid), timeout=25, retries=2)
                used_fallback = True
            except RuntimeError:
                return mon_id, "missing", 0

        if Image is not None and (sprite_format == "webp" or sprite_size > 0):
            with Image.open(io.BytesIO(raw)) as img:
                rgba = img.convert("RGBA")
                if sprite_size > 0:
                    rgba.thumbnail((sprite_size, sprite_size), Image.Resampling.LANCZOS)
                if sprite_format == "webp":
                    rgba.save(dest, format="WEBP", quality=88, method=6)
                else:
                    rgba.save(dest, format="PNG", optimize=True)
        else:
            dest.write_bytes(raw)

        status = "fallback" if used_fallback else "downloaded"
        return mon_id, status, dest.stat().st_size

    print(
        f"  Descargando sprites 2D ({len(mon_ids)} formas, {sprite_format.upper()}, "
        f"máx. {sprite_size}px, {workers} hilos)..."
    )
    completed = 0
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [pool.submit(fetch_and_save_sprite, mid) for mid in mon_ids]
        for fut in as_completed(futures):
            mon_id, status, nbytes = fut.result()
            completed += 1
            if status == "cached":
                cached += 1
                sprite_bytes += nbytes
            elif status == "downloaded":
                downloaded += 1
                sprite_bytes += nbytes
            elif status == "fallback":
                downloaded += 1
                fallback_art += 1
                sprite_bytes += nbytes
            else:
                missing.append(mon_id)
                pokedex_out[mon_id]["sprite"] = None

            if completed % 100 == 0 or completed == len(mon_ids):
                print(
                    f"    [{completed}/{len(mon_ids)}] descargados={downloaded} "
                    f"caché={cached} faltantes={len(missing)}"
                )

    missing.sort()

    # 3. Official modern Type Icons (18 PNGs, cached unless --force-assets)
    types_dir = out_dir / "assets" / "types"
    types_dir.mkdir(parents=True, exist_ok=True)
    type_bytes = 0
    type_count = 0
    for type_name, url in sorted(TYPE_ICON_URLS.items()):
        dest = types_dir / f"{type_name.lower()}.png"
        if force or not dest.exists() or dest.stat().st_size == 0:
            try:
                raw_icon = fetch_bytes(url, timeout=20, retries=2)
                dest.write_bytes(raw_icon)
            except RuntimeError as exc:
                print(f"  Aviso: no se pudo descargar ícono de tipo {type_name} ({exc})")
                continue
        if dest.exists() and dest.stat().st_size > 0:
            type_bytes += dest.stat().st_size
            type_count += 1

    total_bytes = sheet_bytes + sprite_bytes + type_bytes
    print(
        f"  Assets listos: {downloaded} descargados ({fallback_art} fallback artwork), "
        f"{cached} en caché, {type_count}/18 íconos de tipo, {len(missing)} faltantes | "
        f"{total_bytes / (1024 * 1024):.2f} MB total"
    )

    return {
        "pokemonSheet": {
            "path": "assets/sheets/pokemonicons-sheet.png",
            "tileWidth": 40,
            "tileHeight": 30,
            "columns": 12,
        },
        "itemSheet": {
            "path": "assets/sheets/itemicons-sheet.png",
            "tileWidth": 24,
            "tileHeight": 24,
            "columns": 16,
        },
        "typeIconsPath": "assets/types",
        "typeIconsCount": type_count,
        "pokemonSpriteFormat": sprite_format,
        "pokemonSpriteSize": sprite_size,
        "pokemonSpritesCount": len(mon_ids) - len(missing),
        "totalBytes": total_bytes,
        "missingSprites": missing,
    }


def parse_args() -> argparse.Namespace:
    default_out = Path(__file__).resolve().parent.parent / "data"
    parser = argparse.ArgumentParser(
        description="Descarga y normaliza los datos de Pokémon Champions en JSON para el Team Builder."
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=default_out,
        help=f"Directorio de salida (por defecto: {default_out})",
    )
    parser.add_argument(
        "--format",
        choices=["all", "doubles", "singles"],
        default="all",
        help="Formato competitivo a descargar (por defecto: all)",
    )
    parser.add_argument(
        "--live",
        action="store_true",
        help="Descarga cada Pokémon directamente desde la rama champions-data (más lento, pero captura del día).",
    )
    parser.add_argument(
        "--compact",
        action="store_true",
        help="Guarda el JSON minificado sin espacios (útil para producción).",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=16,
        help="Cantidad de hilos concurrentes al descargar en paralelo (por defecto: 16).",
    )
    parser.add_argument(
        "--skip-assets",
        action="store_true",
        help="Omite la descarga de spritesheets y sprites 2D (conserva los existentes en disco).",
    )
    parser.add_argument(
        "--force-assets",
        action="store_true",
        help="Vuelve a descargar todos los spritesheets y sprites 2D aunque ya estén en caché.",
    )
    parser.add_argument(
        "--sprite-format",
        choices=["webp", "png"],
        default="webp",
        help="Formato para los renders 2D individuales (por defecto: webp; cae a png si falta Pillow).",
    )
    parser.add_argument(
        "--sprite-size",
        type=int,
        default=256,
        help="Tamaño máximo en px para los renders 2D (por defecto: 256; 0 mantiene resolución original).",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    t0 = time.time()
    selected_formats = ["doubles", "singles"] if args.format == "all" else [args.format]

    sprite_format = args.sprite_format
    if sprite_format == "webp" and Image is None:
        print("Aviso: Pillow no está instalado; usando PNG sin redimensionar para los sprites.")
        sprite_format = "png"

    print("1/5 Descargando índice y fuentes de referencia...")
    with ThreadPoolExecutor(max_workers=10) as pool:
        future_map = {
            "manifest": pool.submit(fetch_json, URLS["manifest"]),
            "live_index": pool.submit(fetch_json, URLS["live_index"]),
            "pokedex": pool.submit(fetch_json, URLS["pokedex"]),
            "moves": pool.submit(fetch_json, URLS["moves"]),
            "abilities": pool.submit(fetch_json, URLS["abilities"]),
            "items": pool.submit(fetch_json, URLS["items"]),
            "static_index": pool.submit(fetch_json, URLS["static_index"]),
            "learnsets_gen9": pool.submit(fetch_json, URLS["learnsets_gen9"]),
            "forms_index": pool.submit(fetch_json, URLS["forms_index"]),
            "pokeapi_list": pool.submit(fetch_json, URLS["pokeapi_list"]),
            "natures": pool.submit(fetch_json, URLS["natures"]),
            "type_chart": pool.submit(fetch_json, URLS["type_chart"]),
        }
        ref_raw = {k: fut.result() for k, fut in future_map.items()}

    live_index = ref_raw["live_index"]
    index_by_name = {p["name"]: p for p in live_index.get("pokemon") or []}

    print("2/5 Descargando estadísticas de combate (Battle Data)...")
    formats_data: dict[str, dict[str, Any]] = {}
    if args.live:
        for fmt in selected_formats:
            formats_data[fmt] = build_format_from_live(
                fmt, live_index, ref_raw["pokedex"], workers=args.workers
            )
    else:
        for fmt in selected_formats:
            pack_key = f"pack_{fmt}"
            print(f"  Descargando paquete precompilado: {fmt}...")
            pack = fetch_json(URLS[pack_key], gzipped=True)
            formats_data[fmt] = build_format_from_pack(
                fmt, pack, index_by_name, ref_raw["pokedex"]
            )

    active_ids: set[str] = set()
    for fmt_payload in formats_data.values():
        active_ids.update(fmt_payload["pokemon"].keys())

    doubles_ids = set(formats_data["doubles"]["pokemon"].keys()) if "doubles" in formats_data else None
    singles_ids = set(formats_data["singles"]["pokemon"].keys()) if "singles" in formats_data else None

    prev_pokedex = load_existing_json(args.out / "reference" / "pokedex.json")
    prev_learnsets = load_existing_json(args.out / "reference" / "learnsets.json")

    if isinstance(prev_pokedex, dict) and prev_pokedex:
        prev_legal = {
            k
            for k, v in prev_pokedex.items()
            if isinstance(v, dict)
            and not v.get("isMega")
            and (v.get("legalInDoubles", True) or v.get("legalInSingles", True))
        }
        last_refresh_diff = {
            "added": sorted(active_ids - prev_legal),
            "removed": sorted(prev_legal - active_ids),
        }
    else:
        last_refresh_diff = {"added": [], "removed": []}

    print("3/5 Normalizando diccionarios de referencia (Pokédex, Megas, movimientos, habilidades, objetos, tipos)...")
    reference = build_reference_data(
        active_ids=active_ids,
        formats_data=formats_data,
        pokedex_raw=ref_raw["pokedex"],
        moves_raw=ref_raw["moves"],
        abilities_raw=ref_raw["abilities"],
        items_raw=ref_raw["items"],
        static_index=ref_raw["static_index"],
        learnsets_gen9=ref_raw["learnsets_gen9"],
        natures_raw=ref_raw["natures"],
        type_chart_raw=ref_raw["type_chart"],
        forms_index=ref_raw["forms_index"],
        pokeapi_list=ref_raw["pokeapi_list"],
        sprite_ext=sprite_format,
        prev_pokedex=prev_pokedex if isinstance(prev_pokedex, dict) else None,
        prev_learnsets=prev_learnsets if isinstance(prev_learnsets, dict) else None,
        doubles_ids=doubles_ids,
        singles_ids=singles_ids,
    )

    assets_meta: dict[str, Any] | None = None
    if args.skip_assets:
        print("4/5 Omitiendo descarga de assets 2D (--skip-assets).")
        # Preserve existing sprite existence check cleanly
        for mon_id, entry in reference["pokedex"].items():
            sprite_rel = entry.get("sprite")
            if sprite_rel and not (args.out / sprite_rel).exists():
                entry["sprite"] = None
    else:
        print("4/5 Descargando assets 2D (spritesheets + renders HOME)...")
        assets_meta = download_assets(
            args.out,
            reference["pokedex"],
            sprite_format=sprite_format,
            sprite_size=args.sprite_size,
            workers=args.workers,
            force=args.force_assets,
        )

    print(f"5/5 Escribiendo archivos JSON en {args.out}...")
    written_files: list[tuple[str, int]] = []

    for fmt, payload in formats_data.items():
        rel = Path("formats") / f"{fmt}.json"
        size = write_json(args.out / rel, payload, compact=args.compact)
        written_files.append((str(rel), size))

    for ref_name, payload in reference.items():
        rel = Path("reference") / f"{ref_name}.json"
        size = write_json(args.out / rel, payload, compact=args.compact)
        written_files.append((str(rel), size))

    metadata = {
        "schemaVersion": 1,
        "downloadedAt": datetime.now(timezone.utc).isoformat(),
        "source": {
            "mode": "live-champions-data" if args.live else "mobile-packs",
            "capturedOn": live_index.get("capturedOn", ""),
            "manifestGeneratedAt": ref_raw["manifest"].get("generated_at"),
            "formatsUpdated": {
                fmt: payload.get("updated", "") for fmt, payload in formats_data.items()
            },
            "attribution": (
                "MunchStats (Pokemon Champions in-game Battle Data & Showdown data), "
                "otterlyclueless/pokemon-champions-data y PokeAPI/sprites"
            ),
        },
        "mechanics": {
            "level": 50,
            "spTotalMax": 66,
            "spStatMax": 32,
            "ivsFixed": 31,
            "megaEnabled": True,
            "teraEnabled": False,
        },
        "lastRefreshDiff": last_refresh_diff,
        "formats": selected_formats,
        "counts": {
            **{f"{fmt}Species": payload["speciesCount"] for fmt, payload in formats_data.items()},
            "pokedexEntries": len(reference["pokedex"]),
            "megaForms": sum(1 for p in reference["pokedex"].values() if p["isMega"]),
            "moves": len(reference["moves"]),
            "abilities": len(reference["abilities"]),
            "items": len(reference["items"]),
            "natures": len(reference["natures"]),
            "learnsets": len(reference["learnsets"]),
        },
    }
    if assets_meta is not None:
        metadata["assets"] = assets_meta
    meta_size = write_json(args.out / "metadata.json", metadata, compact=args.compact)
    written_files.append(("metadata.json", meta_size))

    elapsed = time.time() - t0
    total_kb = sum(sz for _, sz in written_files) / 1024
    print(f"\nListo en {elapsed:.1f}s ({total_kb:.1f} KB en JSON):")
    for rel, sz in written_files:
        print(f"  - {rel:<28} {sz / 1024:7.1f} KB")

    return 0


if __name__ == "__main__":
    sys.exit(main())
