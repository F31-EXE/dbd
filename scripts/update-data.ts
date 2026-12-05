// Обновляет data/perks.json и data/characters.json из публичного API игры
// и чистит ссылки на перки в data/builds.json.
// Запуск: node scripts/update-data.ts   (Node 22.18+; переменная DBD_API_URL — другой источник)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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
// иконки: скачать с вики игры недостающие (data/perk-icons/<id>.png)
try {
  const dir = new URL('../data/perk-icons/', import.meta.url);
  mkdirSync(dir, { recursive: true });
  const missing = merged.perks.filter((p: { id: string }) => !existsSync(new URL(`${p.id}.png`, dir)));
  if (missing.length) {
    const WIKI = 'https://deadbydaylight.wiki.gg';
    const html = await (await fetch(`${WIKI}/wiki/Perks`, { headers: { 'User-Agent': 'dbd-helper-updater' } })).text();
    const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, '');
    const stem = (f: string) => norm(f.split('/').pop()!.replace(/\.(png|webp)$/i, '').replace(/^(T_UI_)?icons?perks?_/i, ''));
    const byFile = new Map<string, string>();
    const byTitle = new Map<string, string>();
    for (const m of html.matchAll(/href="\/wiki\/File:((?:T_UI_)?Icons?Perks?_[^"]+?\.png)"[^>]*?title="([^"]+)"/gi)) {
      byFile.set(stem(m[1]), m[1]);
      byTitle.set(norm(m[2].replace(/&#0?39;|&amp;/g, '')), m[1]);
    }
    let got = 0;
    for (const p of missing as { id: string; name: string; image?: string; aliases?: string[] }[]) {
      let file = p.image ? byFile.get(stem(p.image)) : undefined;
      for (const n of [p.name, ...(p.aliases ?? [])]) file ??= byTitle.get(norm(n)) ?? byTitle.get(norm(n.replace(/^hex:\s*/i, '')));
      if (!file) { console.warn(`icon: not found on wiki — ${p.name}`); continue; }
      await new Promise((r) => setTimeout(r, 2500)); // вики ограничивает частоту запросов
      const res = await fetch(`${WIKI}/images/${file}`, { headers: { 'User-Agent': 'dbd-helper-updater' } });
      if (!res.ok) { console.warn(`icon: ${p.name} — HTTP ${res.status}`); continue; }
      writeFileSync(new URL(`${p.id}.png`, dir), Buffer.from(await res.arrayBuffer()));
      got++;
    }
    console.log(`icons: missing ${missing.length}, downloaded ${got}`);
    if (got) changed = true;
  }
} catch (e) {
  console.warn('icons: skipped —', (e as Error).message);
}

console.log(changed ? 'data updated' : 'no changes');
