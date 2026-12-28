import { useEffect, useState } from 'react';
import type {
  AbilityEntry,
  BattleFormat,
  ChampionsMetadata,
  ChampionsReferenceData,
  FormatData,
  ItemEntry,
  LearnsetEntry,
  MoveEntry,
  NatureEntry,
  PokedexEntry,
  TypeChartData,
} from '../types/champions';

interface ReferenceBundle {
  metadata: ChampionsMetadata;
  reference: ChampionsReferenceData;
}

let cachedReferencePromise: Promise<ReferenceBundle> | null = null;
let cachedReference: ReferenceBundle | null = null;

const cachedFormatPromises = new Map<BattleFormat, Promise<FormatData>>();
const cachedFormats = new Map<BattleFormat, FormatData>();

let cacheVersion = 0;
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const fn of listeners) {
    fn();
  }
}

function useCacheVersion(): number {
  const [ver, setVer] = useState(cacheVersion);
  useEffect(() => {
    const listener = () => setVer(cacheVersion);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return ver;
}

async function fetchJson<T>(url: string): Promise<T> {
  const bust = cacheVersion > 0 ? `?v=${cacheVersion}` : '';
  const res = await fetch(`${url}${bust}`, {
    cache: cacheVersion > 0 ? 'no-store' : 'default',
  });
  if (!res.ok) {
    throw new Error(`No se pudo cargar ${url} (${res.status})`);
  }
  return (await res.json()) as T;
}

function loadReferenceBundle(): Promise<ReferenceBundle> {
  if (!cachedReferencePromise) {
    cachedReferencePromise = Promise.all([
      fetchJson<ChampionsMetadata>('/data/metadata.json'),
      fetchJson<Record<string, PokedexEntry>>('/data/reference/pokedex.json'),
      fetchJson<Record<string, MoveEntry>>('/data/reference/moves.json'),
      fetchJson<Record<string, AbilityEntry>>('/data/reference/abilities.json'),
      fetchJson<Record<string, ItemEntry>>('/data/reference/items.json'),
      fetchJson<Record<string, NatureEntry>>('/data/reference/natures.json'),
      fetchJson<Record<string, LearnsetEntry>>('/data/reference/learnsets.json'),
      fetchJson<TypeChartData>('/data/reference/type_chart.json'),
    ])
      .then(
        ([
          metadata,
          pokedex,
          moves,
          abilities,
          items,
          natures,
          learnsets,
          typeChart,
        ]) => {
          const bundle: ReferenceBundle = {
            metadata,
            reference: {
              pokedex,
              moves,
              abilities,
              items,
              natures,
              learnsets,
              typeChart,
            },
          };
          cachedReference = bundle;
          return bundle;
        }
      )
      .catch((err) => {
        cachedReferencePromise = null;
        throw err;
      });
  }
  return cachedReferencePromise;
}

function loadFormat(format: BattleFormat): Promise<FormatData> {
  const existing = cachedFormatPromises.get(format);
  if (existing) return existing;

  const promise = fetchJson<FormatData>(`/data/formats/${format}.json`)
    .then((data) => {
      cachedFormats.set(format, data);
      return data;
    })
    .catch((err) => {
      cachedFormatPromises.delete(format);
      throw err;
    });

  cachedFormatPromises.set(format, promise);
  return promise;
}

export async function refreshChampionsData(): Promise<{
  ok: boolean;
  durationMs?: number;
  metadata?: ChampionsMetadata;
  error?: string;
}> {
  try {
    const res = await fetch('/api/refresh-data', { method: 'POST' });
    if (res.status === 404) {
      return {
        ok: false,
        error: 'Disponible solo en modo local (npm run dev / abrir-teambuilder.sh).',
      };
    }
    const body = (await res.json()) as {
      ok?: boolean;
      durationMs?: number;
      metadata?: ChampionsMetadata;
      error?: string;
    };
    if (!res.ok || !body.ok) {
      return {
        ok: false,
        error: body.error || `Error al actualizar datos (${res.status}).`,
      };
    }

    cachedReference = null;
    cachedReferencePromise = null;
    cachedFormats.clear();
    cachedFormatPromises.clear();
    cacheVersion += 1;
    notifyListeners();

    return {
      ok: true,
      durationMs: body.durationMs,
      metadata: body.metadata,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Error de red al actualizar datos.',
    };
  }
}

export function useReferenceData() {
  const version = useCacheVersion();
  const [bundle, setBundle] = useState<ReferenceBundle | null>(cachedReference);
  const [loading, setLoading] = useState<boolean>(!cachedReference);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cachedReference) {
      setBundle(cachedReference);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    loadReferenceBundle()
      .then((data) => {
        if (active) {
          setBundle(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Error al cargar datos');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [version]);

  return {
    metadata: bundle?.metadata ?? null,
    reference: bundle?.reference ?? null,
    loading,
    error,
  };
}

export function useFormatData(format: BattleFormat | null) {
  const version = useCacheVersion();
  const initial = format ? (cachedFormats.get(format) ?? null) : null;
  const [formatData, setFormatData] = useState<FormatData | null>(initial);
  const [loading, setLoading] = useState<boolean>(Boolean(format && !initial));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!format) {
      setFormatData(null);
      setLoading(false);
      return;
    }
    const cached = cachedFormats.get(format);
    if (cached) {
      setFormatData(cached);
      setLoading(false);
      setError(null);
      return;
    }

    let active = true;
    setLoading(true);
    loadFormat(format)
      .then((data) => {
        if (active) {
          setFormatData(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Error al cargar formato');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [format, version]);

  return { formatData, loading, error };
}
