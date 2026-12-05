import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import seedPerks from '../../data/perks.json';
import seedBuilds from '../../data/builds.json';
import seedCharacters from '../../data/characters.json';
import seedOverrides from '../../data/overrides.json';
import { readFile, repoFromDataUrl, utf8ToBase64, writeFile } from './github';
import { emptyOverrides, normalizeOverride, type OverridesFile, type PerkOverride } from './overrides';
import { mergePerks, normalizeApiCharacters, normalizeApiPerks, resolvePerkId } from './merge';
import type { Build, BuildsFile, CharactersFile, Dataset, Perk, PerksFile } from './types';

/** Откуда приложение берёт свежие сборки и перки (их обновляет GitHub Action). */
export const DEFAULT_DATA_URL = 'https://raw.githubusercontent.com/f31-exe/dbd/main/data/';
/** Публичное API с официальными описаниями перков. */
export const DEFAULT_API_URL = 'https://dbd.tricky.lol/api/';

const K = {
  dataset: 'dbd:dataset:v1',
  settings: 'dbd:settings:v1',
  myBuilds: 'dbd:my-builds:v1',
  lastUpdate: 'dbd:last-update:v1',
};

export interface Settings { dataUrl: string; apiUrl: string; autoUpdate: boolean; themeMode: 'system' | 'light' | 'dark' }
export const DEFAULT_SETTINGS: Settings = { dataUrl: DEFAULT_DATA_URL, apiUrl: DEFAULT_API_URL, autoUpdate: true, themeMode: 'system' };

export function seedDataset(): Dataset {
  return {
    perks: seedPerks as PerksFile,
    builds: seedBuilds as BuildsFile,
    characters: seedCharacters as CharactersFile,
    overrides: seedOverrides as OverridesFile,
  };
}

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
const writeJson = (key: string, v: unknown) => AsyncStorage.setItem(key, JSON.stringify(v));

export async function loadDataset(): Promise<Dataset> {
  const seed = seedDataset();
  const cached = await readJson<Dataset | null>(K.dataset, null);
  if (!cached) return seed;
  // кэш мог устареть относительно новой версии приложения
  return {
    perks: newer(cached.perks, seed.perks),
    builds: newer(cached.builds, seed.builds),
    characters: newer(cached.characters, seed.characters),
    overrides: newer(cached.overrides ?? emptyOverrides(), seed.overrides),
  };
}

function newer<T extends { updated: string }>(a: T, b: T): T {
  return Date.parse(a?.updated ?? '') >= Date.parse(b.updated) ? a : b;
}

export const loadSettings = () => readJson<Settings>(K.settings, DEFAULT_SETTINGS).then((s) => ({ ...DEFAULT_SETTINGS, ...s }));
export const saveSettings = (s: Settings) => writeJson(K.settings, s);
export const loadMyBuilds = () => readJson<Build[]>(K.myBuilds, []);
export const saveMyBuilds = (b: Build[]) => writeJson(K.myBuilds, b);
export const loadLastUpdate = () => readJson<string | null>(K.lastUpdate, null);

async function fetchJson(url: string, timeoutMs = 15000): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

const join = (base: string, path: string) => base.replace(/\/+$/, '') + '/' + path;

export interface UpdateReport { ok: boolean; lines: string[]; dataset: Dataset }

/**
 * Обновление данных:
 *  1) свежие сборки/перки из репозитория (их еженедельно собирает анализ обсуждений на Reddit);
 *  2) официальные описания и новые перки напрямую из API игры.
 */
export async function updateDataset(current: Dataset, settings: Settings): Promise<UpdateReport> {
  const lines: string[] = [];
  let ds: Dataset = { ...current };
  let anyOk = false;

  if (settings.dataUrl) {
    for (const [file, key] of [['builds.json', 'builds'], ['perks.json', 'perks'], ['characters.json', 'characters'], ['overrides.json', 'overrides']] as const) {
      try {
        const remote = (await fetchJson(join(settings.dataUrl, file) + `?t=${Date.now()}`)) as any;
        if (!remote?.updated) throw new Error('неверный формат');
        if (Date.parse(remote.updated) > Date.parse((ds as any)[key]?.updated ?? '1970-01-01')) {
          (ds as any)[key] = remote;
          lines.push(`✓ ${file}: загружена версия от ${new Date(remote.updated).toLocaleDateString('ru-RU')}`);
        } else {
          lines.push(`✓ ${file}: уже актуально`);
        }
        anyOk = true;
      } catch (e: any) {
        lines.push(`✗ ${file}: ${e?.message ?? e}`);
      }
    }
  }

  if (settings.apiUrl) {
    try {
      let names: Record<string, string> = {};
      try {
        const chars = normalizeApiCharacters(await fetchJson(join(settings.apiUrl, 'characters')));
        names = chars.names;
        const known = new Set(ds.characters.killers.map((k) => k.id));
        const newKillers = chars.killers.filter((k) => !known.has(k.id));
        if (newKillers.length) {
          ds = { ...ds, characters: { ...ds.characters, killers: [...ds.characters.killers, ...newKillers.map((k) => ({ ...k, tags: [] }))] } };
          lines.push(`✓ Новые убийцы: ${newKillers.map((k) => k.name).join(', ')}`);
        }
      } catch {
        /* персонажи не обязательны */
      }
      const api = normalizeApiPerks(await fetchJson(join(settings.apiUrl, 'perks')), names);
      if (api.length < 20) throw new Error('API вернуло слишком мало перков');
      const merged = mergePerks<Perk>(ds.perks.perks, api);
      ds = { ...ds, perks: { ...ds.perks, perks: merged.perks, updated: new Date().toISOString() } };
      lines.push(`✓ API игры: ${api.length} перков, новых ${merged.added}, обновлено описаний ${merged.updated}`);
      anyOk = true;
    } catch (e: any) {
      lines.push(`✗ API игры: ${e?.message ?? e}`);
    }
  }

  ds = { ...ds, builds: { ...ds.builds, builds: sanitizeBuilds(ds.builds.builds, ds.perks.perks) } };
  if (anyOk) {
    await writeJson(K.dataset, ds);
    await writeJson(K.lastUpdate, new Date().toISOString());
  }
  return { ok: anyOk, lines, dataset: ds };
}

/** Приводит ссылки на перки в сборках к id и убирает перки, которых больше нет. */
export function sanitizeBuilds(builds: Build[], perks: Perk[]): Build[] {
  return builds
    .map((b) => ({ ...b, perks: b.perks.map((p) => resolvePerkId(p, perks)).filter((x): x is string => !!x) }))
    .filter((b) => b.perks.length >= 3);
}

export async function resetCache() {
  await AsyncStorage.multiRemove([K.dataset, K.lastUpdate]);
}

/**
 * Анализ обсуждений сборок прямо с телефона (бесплатно, без ключей).
 * Найденные сборки заменяют прошлые «интернет»-сборки, встроенные остаются.
 */
export async function analyzeOnDevice(current: Dataset, onProgress: (f: number) => void, log: (l: string) => void): Promise<{ dataset: Dataset; found: number }> {
  const { analyzeDiscussions } = await import('./discussions');
  const fresh = await analyzeDiscussions({
    perks: current.perks.perks,
    killers: current.characters.killers,
    fetch: (url, init) => fetch(url, init),
    delayMs: 1200,
    perKiller: true,
    log,
    onProgress,
  });
  if (fresh.length === 0) return { dataset: current, found: 0 };
  const curated = current.builds.builds.filter((b) => !b.source?.startsWith('интернет'));
  const dataset: Dataset = { ...current, builds: { updated: new Date().toISOString(), source: 'встроенные + анализ обсуждений', builds: [...fresh, ...curated] } };
  await writeJson(K.dataset, dataset);
  return { dataset, found: fresh.length };
}


// ---------- админ ----------
const TOKEN_KEY = 'dbd.admin.token';
const ADMIN_KEY = 'dbd:admin:v1';

/** Токен GitHub хранится в защищённом хранилище телефона (в веб-версии — в localStorage). */
export async function saveAdmin(token: string, login: string) {
  if (Platform.OS === 'web') await AsyncStorage.setItem(TOKEN_KEY, token);
  else await SecureStore.setItemAsync(TOKEN_KEY, token);
  await AsyncStorage.setItem(ADMIN_KEY, login);
}
export async function loadAdmin(): Promise<{ token: string; login: string } | null> {
  try {
    const token = Platform.OS === 'web' ? await AsyncStorage.getItem(TOKEN_KEY) : await SecureStore.getItemAsync(TOKEN_KEY);
    const login = await AsyncStorage.getItem(ADMIN_KEY);
    return token ? { token, login: login ?? 'админ' } : null;
  } catch {
    return null;
  }
}
export async function clearAdmin() {
  if (Platform.OS === 'web') await AsyncStorage.removeItem(TOKEN_KEY);
  else await SecureStore.deleteItemAsync(TOKEN_KEY);
  await AsyncStorage.removeItem(ADMIN_KEY);
}

/**
 * Публикует исправление перка для всех игроков:
 * картинка → data/perk-images/<id>.png, текст → data/overrides.json (в репозитории).
 * image: строка (data URI) — новая картинка, null — убрать, undefined — не менять.
 */
export async function publishOverride(opts: {
  token: string; login: string; settings: Settings; ds: Dataset; perkId: string; fields: PerkOverride; image?: string | null;
}): Promise<Dataset> {
  const { token, login, settings, ds, perkId, fields, image } = opts;
  const repo = repoFromDataUrl(settings.dataUrl);
  if (!repo) throw new Error('Источник сборок должен быть ссылкой raw.githubusercontent.com на ваш репозиторий');

  let imagePath = ds.overrides?.perks?.[perkId]?.image;
  if (typeof image === 'string') {
    const b64 = image.includes(',') ? image.split(',')[1] : image;
    const name = `perk-images/${perkId}.png`;
    await writeFile(token, repo, name, b64, `Картинка перка ${perkId} (${login})`);
    imagePath = `${name}?v=${Date.now()}`;
  } else if (image === null) {
    imagePath = undefined;
  }
  const ov = normalizeOverride({ ...fields, image: imagePath, by: login });

  // берём свежий файл из репозитория, чтобы не затереть чужие правки
  const remote = await readFile(token, repo, 'overrides.json');
  const file: OverridesFile = remote ? JSON.parse(remote.text) : emptyOverrides();
  file.perks = file.perks ?? {};
  if (ov) file.perks[perkId] = ov;
  else delete file.perks[perkId];
  file.updated = new Date().toISOString();
  await writeFile(token, repo, 'overrides.json', utf8ToBase64(JSON.stringify(file, null, 1) + '\n'),
    `${ov ? 'Исправление' : 'Сброс исправлений'} перка ${perkId} (${login})`, remote?.sha);

  const next: Dataset = { ...ds, overrides: file };
  await writeJson(K.dataset, next);
  return next;
}
