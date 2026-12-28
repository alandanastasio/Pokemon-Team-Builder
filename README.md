# Pokémon Champions Team Builder

Aplicación web oscura y moderna para armar equipos competitivos de **Pokémon Champions** usando los datos reales de uso del juego (*Battle Data*: movimientos, habilidades, objetos, naturalezas, distribuciones de SP y compañeros).

## Funcionalidades

* **Gestión de equipos:** pantalla de equipos en formato **Dobles** e **Individuales** con creación, renombrado, eliminación y persistencia automática en `localStorage`.
* **Editor de Pokémon:** selector en tabla ordenada por ranking de uso (sprites 2D, búsqueda, filtros por tipo y sugerencias), spreads más usados aplicables en un clic, objetos con mini-íconos, habilidades, movimientos con bordes e íconos oficiales de color por tipo y soporte automático de **Megaevoluciones** (con símbolo oficial `public/mega-symbol.png`).
* **Detalles avanzados de las 6 stats** (con barra lateral persistente para ajustar los 6 SP y la naturaleza en vivo):
  * **HP:** números mágicos (`16n`, `10n − 1`, `4n`, `4n + 1`, `3n` Regenerator, `16n − 1`) y optimizador de *bulk* (`Mixto`, `Físico`, `Especial`).
  * **Atk / SpA:** calculadora de daño Nv. 50 con probabilidades de OHKO y 2HKO, ahorro de SP y próximos cortes.
  * **Def / SpD:** supervivencia a 1 y 2+ golpes frente a las mayores amenazas físicas/especiales del meta.
  * **Vel:** *speed tiers* con soporte para **Tailwind** y **Choice Scarf**, cortes exactos y ahorro de SP.
  * **Naturalezas más usadas:** en modo meta por defecto se evalúan todas las variantes populares de los rivales (umbral `≥ 15%`, agrupadas por `+` / `0` / `−`) junto a una barra comparativa clickeable con las naturalezas más usadas de tu propio Pokémon.
* **Análisis de equipo:** matriz defensiva de 18 tipos (contemplando habilidades y formas Mega), cobertura ofensiva, puntos ciegos del Top 100, alertas (*Item Clause*, Megas, roles e incompletos) y orden interno de velocidad.
* **Sugerencia de compañeros:** recomendaciones en pestaña dedicada y dentro del selector de Pokémon con modos **Equilibrado**, **Meta** y **Sinergia**.
* **Importar / Exportar:** soporte para texto de **Champions (`SPs:`)**, **Pokémon Showdown / Pokepaste (`EVs:`)** con conversión sin pérdida entre SP (`0–32`) y EV (`0–252`), y respaldo **JSON** (equipo individual o biblioteca completa).
* **Actualización por rotación de regulación:** botón **Actualizar** integrado en la app (`POST /api/refresh-data`), detección de Pokémon agregados/salidos y aviso de **no legal** en equipos que incluyan especies fuera del formato actual.

## Descarga de datos

El script `scripts/fetch_data.py` usa la biblioteca estándar de Python 3 (con Pillow opcional para redimensionar y comprimir los renders 2D a WebP; si no está instalado, guarda los PNG originales) y genera archivos **JSON normalizados** + **assets 2D** pensados para ser consumidos directamente por la UI.

```bash
# Descarga completa (Doubles + Singles + diccionarios + spritesheets + renders 2D + íconos de tipos)
python3 scripts/fetch_data.py

# Opciones útiles
python3 scripts/fetch_data.py --format doubles   # Solo Dobles
python3 scripts/fetch_data.py --live             # Captura más reciente del día (rama champions-data)
python3 scripts/fetch_data.py --compact          # JSON minificado para producción
python3 scripts/fetch_data.py --skip-assets      # Solo actualiza JSON sin tocar sprites
python3 scripts/fetch_data.py --force-assets     # Re-descarga todos los spritesheets y renders 2D
python3 scripts/fetch_data.py --sprite-format png --sprite-size 0  # PNG originales sin redimensionar
```

## Estructura de `data/`

```text
data/
├── metadata.json             # Fecha de descarga, diff de rotación, config de assets y reglas de SP (66 total, máx. 32/stat, Nv. 50)
├── formats/
│   ├── doubles.json          # Rankings y uso en Dobles (288 especies)
│   └── singles.json          # Rankings y uso en Individuales (288 especies)
├── reference/
│   ├── pokedex.json          # Especies base + Megaevoluciones (stats base, tipos, habilidades, megaForms, legalidad, icon, sprite)
│   ├── moves.json            # Diccionario de movimientos (tipo, categoría, potencia, precisión, prioridad)
│   ├── abilities.json        # Diccionario de habilidades y descripciones
│   ├── items.json            # Diccionario de objetos, mapeo de Megapiedras -> forma Mega e icon
│   ├── natures.json          # Las 25 naturalezas (+10% / -10%)
│   ├── learnsets.json        # Movimientos aprendibles por Pokémon
│   └── type_chart.json       # Tabla de efectividades 18x18 para análisis defensivo/ofensivo del equipo
└── assets/
    ├── sheets/
    │   ├── pokemonicons-sheet.png  # Mini-íconos 40×30 px en grilla de 12 columnas
    │   └── itemicons-sheet.png     # Íconos de objetos 24×24 px en grilla de 16 columnas
    ├── types/
    │   └── <type>.png              # 18 íconos oficiales de tipo (64×64 PNG)
    └── pokemon/
        └── <id>.webp               # Renders 2D estilo Pokémon HOME (256×256 máx., 376 formas: base + Megas)
```

El símbolo oficial de Megaevolución se almacena en `public/mega-symbol.png`.

### Clave de diseño para la UI
* Todos los objetos se vinculan por **`id` normalizado** (estilo Showdown: minúsculas alfanuméricas, ej. `rillaboom`, `grassyglide`, `assaultvest`, `heatranmega`), permitiendo búsquedas `O(1)` entre uso y referencia.
* Las distribuciones de **Stat Points (SP)** vienen ya parseadas tanto como string (`"32/32/0/0/0/2"`) como objeto numérico (`{ hp, atk, def, spa, spd, spe }`), listas para sliders y calculadoras de estadísticas.
* Las **Megaevoluciones** están enlazadas en `pokedex.json` (`megaForms`) y en `items.json` (`megaEvolutions`), de modo que al equipar una Megapiedra la UI muestra automáticamente las estadísticas, tipos, habilidad y sprite de la forma Mega.
* **Sprites 2D en dos capas:**
  * Listas, rankings, buscador, compañeros y objetos usan los spritesheets en `data/assets/sheets/` con las coordenadas **`icon: { row, col }`** presentes en `pokedex.json` (40×30 px, 12 cols) e `items.json` (24×24 px, 16 cols).
  * Las tarjetas del equipo y el panel de entrenamiento usan los renders individuales referenciados en **`pokedex[id].sprite`** (`assets/pokemon/<id>.webp`).

## Aplicación web (UI)

Construida con **React + TypeScript + Vite + Tailwind CSS**.

```bash
# Instalar dependencias
npm install

# Levantar en desarrollo (http://localhost:5173)
npm run dev

# Build de producción (verifica tipos + genera dist/)
npm run build
```

### Lanzador rápido (sin abrir consola)

También podés abrir la app desde el menú de aplicaciones de Ubuntu buscando **Pokémon Champions Team Builder**, o ejecutando:

```bash
./abrir-teambuilder.sh          # Inicia el servidor en segundo plano y abre el navegador
./abrir-teambuilder.sh --stop   # Detiene el servidor en segundo plano
```

Los datos y sprites de `data/` se sirven desde `public/data` (enlace simbólico a `../data`).
