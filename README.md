# Pokémon Champions Team Builder

Aplicación para armar equipos competitivos de **Pokémon Champions** usando los datos reales de uso del juego (*Battle Data*: movimientos, habilidades, objetos, naturalezas, distribuciones de SP y compañeros).

## Descarga de datos

El script `scripts/fetch_data.py` usa la biblioteca estándar de Python 3 (con Pillow opcional para redimensionar y comprimir los renders 2D a WebP; si no está instalado, guarda los PNG originales) y genera archivos **JSON normalizados** + **assets 2D** pensados para ser consumidos directamente por la UI.

```bash
# Descarga completa (Doubles + Singles + diccionarios + spritesheets + renders 2D)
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
├── metadata.json             # Fecha de descarga, conteos, config de assets y reglas de SP (66 total, máx. 32/stat, Nv. 50)
├── formats/
│   ├── doubles.json          # Rankings y uso en Dobles (288 especies)
│   └── singles.json          # Rankings y uso en Individuales (288 especies)
├── reference/
│   ├── pokedex.json          # Especies base + Megaevoluciones (stats base, tipos, habilidades, megaForms, icon, sprite)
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
    └── pokemon/
        └── <id>.webp               # Renders 2D estilo Pokémon HOME (256×256 máx., 376 formas: base + Megas)
```

### Clave de diseño para la UI
* Todos los objetos se vinculan por **`id` normalizado** (estilo Showdown: minúsculas alfanuméricas, ej. `rillaboom`, `grassyglide`, `assaultvest`, `heatranmega`), permitiendo búsquedas `O(1)` entre uso y referencia.
* Las distribuciones de **Stat Points (SP)** vienen ya parseadas tanto como string (`"32/32/0/0/0/2"`) como objeto numérico (`{ hp, atk, def, spa, spd, spe }`), listas para sliders y calculadoras de estadísticas.
* Las **Megaevoluciones** están enlazadas en `pokedex.json` (`megaForms`) y en `items.json` (`megaEvolutions`), de modo que al equipar una Megapiedra la UI puede mostrar automáticamente las estadísticas, tipos, habilidad y sprite de la forma Mega.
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
