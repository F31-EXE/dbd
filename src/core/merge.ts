// Чистая логика нормализации/слияния данных. Без импортов — используется
// и в приложении, и в Node-скриптах обновления (scripts/*.ts).

export function slug(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function stripHtml(s: string): string {
  return s
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li>/gi, '\n• ')
    .replace(/<\/(p|li|ul)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Подставляет значения {0}, {1}… (берём значения всех трёх уровней перка: "1/2/3"). */
export function fillTunables(desc: string, tunables: unknown): string {
  const fmt = (t: unknown, m: string) => {
    if (Array.isArray(t)) return [...new Set(t.map(String))].join('/');
    return t == null ? m : String(t);
  };
  // Старый формат API: {0}, {1}… — индексы в массиве tunables.
  if (Array.isArray(tunables)) desc = desc.replace(/\{(\d+)\}/g, (m, i) => fmt(tunables[Number(i)], m));
  // Новый формат: {Tunable.S02P03.Haste%} — ключ (последняя часть, в нижнем регистре) в объекте tunables.
  const obj: Record<string, unknown> = {};
  if (tunables && typeof tunables === 'object' && !Array.isArray(tunables)) {
    for (const [k, v] of Object.entries(tunables as Record<string, unknown>)) obj[k.toLowerCase()] = v;
  }
  desc = desc.replace(/\{Tunable\.[^}]*?\.([^.}]+)\}/g, (m, key: string) => fmt(obj[key.toLowerCase()], '?'));
  // {Keyword.Exhausted} → Exhausted, {Keyword.DeepWound} → Deep Wound, {Input.Interact} → Interact.
  const INPUT: Record<string, string> = { activatablebutton1: 'Active Ability', activatablebutton2: 'Active Ability 2', useitem: 'Use Item' };
  desc = desc.replace(/\{Input\.([^}]+)\}/g, (_m, w: string) => INPUT[w.toLowerCase()] ?? w.replace(/([a-z])([A-Z])/g, '$1 $2'));
  desc = desc.replace(/\{Keyword\.([^}]+)\}/g, (_m, w: string) => {
    const s = w.split('.').pop()!.replace(/([a-z])([A-Z])/g, '$1 $2');
    return s[0].toUpperCase() + s.slice(1);
  });
  return desc;
}

const TAG_RULES: [RegExp, string, 'survivor' | 'killer' | 'both'][] = [
  [/exhausted/i, 'exhaust', 'survivor'],
  [/haste|sprint|vault|pallet|window/i, 'chase', 'both'],
  [/heal/i, 'heal', 'survivor'],
  [/aura|reveal|notification|see the/i, 'info', 'both'],
  [/generator|repair/i, 'gen', 'survivor'],
  [/unhook|rescued|endurance/i, 'anti-tunnel', 'survivor'],
  [/dying state|recover/i, 'anti-slug', 'survivor'],
  [/totem|boon/i, 'totem', 'survivor'],
  [/regress|blocked|block(s)? the generator|loses \d+|generator.*explod/i, 'regression', 'killer'],
  [/^hex:|hex totem/i, 'hex', 'killer'],
  [/scourge hook/i, 'scourge', 'killer'],
  [/exposed|mori/i, 'lethal', 'killer'],
  [/exit gate|all generators are completed|endgame/i, 'endgame', 'both'],
  [/hook/i, 'hook', 'killer'],
];

export function inferTags(name: string, desc: string, role: 'survivor' | 'killer'): string[] {
  const text = `${name} ${desc}`;
  const tags = new Set<string>();
  for (const [re, tag, r] of TAG_RULES) {
    if ((r === 'both' || r === role) && re.test(text)) tags.add(tag);
  }
  return [...tags];
}

export interface NormalizedApiPerk {
  id: string;
  name: string;
  role: 'survivor' | 'killer';
  desc: string;
  owner?: string;
  common?: boolean;
  image?: string;
}

/**
 * Нормализует ответ API со списком перков (dbd.tricky.lol/api/perks и похожие).
 * Формат допускается гибкий: объект {key: perk} или массив перков.
 */
export function normalizeApiPerks(raw: unknown, characterNames: Record<string, string> = {}): NormalizedApiPerk[] {
  const list: any[] = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.values(raw as object) : [];
  const out: NormalizedApiPerk[] = [];
  for (const p of list) {
    if (!p || typeof p !== 'object' || typeof p.name !== 'string') continue;
    const role = String(p.role ?? '').toLowerCase();
    if (role !== 'survivor' && role !== 'killer') continue;
    const descRaw = typeof p.description === 'string' ? p.description : '';
    const desc = stripHtml(fillTunables(descRaw, p.tunables));
    const ch = p.character;
    const owner = ch == null || ch === -1 || ch === '' ? undefined : characterNames[String(ch)] ?? (typeof ch === 'string' ? ch : undefined);
    const image = typeof p.image === 'string' && p.image ? p.image : undefined;
    const common = ch == null || ch === -1 || ch === '' || ch === 'None';
    out.push({ id: slug(p.name), name: p.name.trim(), role, desc, owner, common: common || undefined, image });
  }
  return out;
}

/** Карта "id персонажа в API" -> имя. */
export function normalizeApiCharacters(raw: unknown): { names: Record<string, string>; killers: { id: string; name: string }[]; survivors: { id: string; name: string }[] } {
  const names: Record<string, string> = {};
  const killers: { id: string; name: string }[] = [];
  const survivors: { id: string; name: string }[] = [];
  const entries: [string, any][] = Array.isArray(raw)
    ? raw.map((v, i) => [String(v?.id ?? i), v])
    : raw && typeof raw === 'object' ? Object.entries(raw as object) : [];
  for (const [key, c] of entries) {
    if (!c || typeof c.name !== 'string') continue;
    names[key] = c.name;
    if (c.id != null) names[String(c.id)] = c.name;
    const item = { id: slug(c.name.replace(/^The\s+/i, '')), name: c.name };
    if (String(c.role).toLowerCase() === 'killer') killers.push(item);
    else if (String(c.role).toLowerCase() === 'survivor') survivors.push(item);
  }
  return { names, killers, survivors };
}

interface PerkLike {
  id: string; name: string; role: 'survivor' | 'killer'; tags: string[];
  desc?: string; owner?: string; aliases?: string[]; ru?: string; ruDesc?: string; tier?: string; image?: string; common?: boolean;
}

/** Сливает базу перков с данными из API: обновляет описания, добавляет новые перки. */
export function mergePerks<T extends PerkLike>(base: T[], api: NormalizedApiPerk[]): { perks: T[]; added: number; updated: number } {
  const byKey = new Map<string, T>();
  for (const p of base) {
    byKey.set(p.id, p);
    byKey.set(slug(p.name), p);
    for (const a of p.aliases ?? []) byKey.set(slug(a), p);
  }
  let added = 0;
  let updated = 0;
  const result = base.map((p) => ({ ...p }));
  const resultById = new Map(result.map((p) => [p.id, p]));
  for (const a of api) {
    const existing = byKey.get(a.id);
    if (existing) {
      const r = resultById.get(existing.id)!;
      if (a.desc && r.desc !== a.desc) { r.desc = a.desc; updated++; }
      if (a.owner) { r.owner = a.owner; delete r.common; }
      else if (a.common) r.common = true;
      if (a.image && r.image !== a.image) { r.image = a.image; updated++; }
      if (r.name !== a.name) {
        r.aliases = [...new Set([...(r.aliases ?? []), r.name])];
        r.name = a.name;
      }
    } else {
      const np = { id: a.id, name: a.name, role: a.role, desc: a.desc, owner: a.owner, common: a.common, image: a.image, tags: inferTags(a.name, a.desc, a.role), tier: 'B' } as unknown as T;
      result.push(np);
      resultById.set(a.id, np);
      byKey.set(a.id, np);
      added++;
    }
  }
  return { perks: result, added, updated };
}

/** Находит перк по id / имени / алиасу. */
export function resolvePerkId(ref: string, perks: { id: string; name: string; aliases?: string[] }[]): string | undefined {
  const k = slug(ref);
  for (const p of perks) {
    if (p.id === k || slug(p.name) === k || (p.aliases ?? []).some((a) => slug(a) === k)) return p.id;
  }
  return undefined;
}
