// Обновляет data/perks.json и data/characters.json из публичного API игры
// и чистит ссылки на перки в data/builds.json.
// Запуск: node scripts/update-data.ts   (Node 22.18+; переменная DBD_API_URL — другой источник)
import { readFileSync, writeFileSync } from 'node:fs';
import { mergePerks, normalizeApiCharacters, normalizeApiPerks, resolvePerkId } from '../src/core/merge.ts';

const API = (process.env.DBD_API_URL ?? 'https://dbd.tricky.lol/api/').replace(/\/+$/, '') + '/';
const read = (f: string) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const write = (f: string, d: unknown) => writeFileSync(new URL(`../data/${f}`, import.meta.url), JSON.stringify(d, null, 1) + '\n');

async function get(path: string): Promise<unknown> {
  const res = await fetch(API + path, { headers: { Accept: 'application/json', 'User-Agent': 'dbd-helper-updater' } });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

const perksFile = read('perks.json');
const charsFile = read('characters.json');
const buildsFile = read('builds.json');
const now = new Date().toISOString();
let changed = false;

let names: Record<string, string> = {};
try {
  const chars = normalizeApiCharacters(await get('characters'));
  names = chars.names;
  const known = new Set(charsFile.killers.map((k: { id: string }) => k.id));
  const fresh = chars.killers.filter((k) => !known.has(k.id));
  if (fresh.length) {
    charsFile.killers.push(...fresh.map((k) => ({ ...k, tags: [] })));
    charsFile.updated = now;
    write('characters.json', charsFile);
    changed = true;
  }
  console.log(`characters: ${chars.killers.length} killers, ${chars.survivors.length} survivors, new killers: ${fresh.map((k) => k.name).join(', ') || '—'}`);
} catch (e) {
  console.warn('characters: skipped —', (e as Error).message);
}

const api = normalizeApiPerks(await get('perks'), names);
if (api.length < 20) throw new Error(`API returned only ${api.length} perks — aborting`);
const merged = mergePerks(perksFile.perks, api);
console.log(`perks: api ${api.length}, added ${merged.added}, descriptions updated ${merged.updated}`);
if (merged.added || merged.updated) {
  write('perks.json', { ...perksFile, updated: now, source: `встроенная база + ${API}`, perks: merged.perks });
  changed = true;
}

// сборки: привести названия перков к id
let fixed = 0;
for (const b of buildsFile.builds) {
  const ids = b.perks.map((p: string) => resolvePerkId(p, merged.perks)).filter(Boolean);
  if (ids.join() !== b.perks.join()) { b.perks = ids; fixed++; }
}
if (fixed) { buildsFile.updated = now; write('builds.json', buildsFile); changed = true; }
console.log(changed ? 'data updated' : 'no changes');
